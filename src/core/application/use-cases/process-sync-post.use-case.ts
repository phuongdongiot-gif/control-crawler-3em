import { Injectable, Logger } from '@nestjs/common';
import * as cheerio from 'cheerio';
import { AiPort } from '../ports/ai.port';
import { WpPushPort } from '../ports/wp-push.port';
import { PostEntity } from '../../domain/entities/post.entity';

import { ConfigService } from '@nestjs/config';

@Injectable()
export class ProcessSyncPostUseCase {
  private readonly logger = new Logger(ProcessSyncPostUseCase.name);

  constructor(
    private readonly aiPort: AiPort,
    private readonly wpPushPort: WpPushPort,
    private readonly configService: ConfigService,
  ) {}

  async execute(post: PostEntity, jobId: string | number) {
    this.logger.log(`[Job ${jobId}] Bắt đầu xử lý bài: ${post.title}`);
    try {
      // 1. Bỏ qua AI (Push thẳng dữ liệu thô)
      const aiResult = {
        newTitle: post.title,
        newContent: post.content,
        seoTitle: post.seoData?.title || post.title,
        seoDescription: post.seoData?.description || ''
      };
      let newContent = aiResult.newContent;

      // 2. Tải & Upload Ảnh Đại Diện (Thumbnail)
      let featuredMediaId: number | undefined = undefined;
      if (post.thumbnail) {
        try {
          const uploadedThumb = await this.wpPushPort.uploadImage(post.thumbnail);
          featuredMediaId = uploadedThumb.id;
          this.logger.log(`[Job ${jobId}] Upload xong Thumbnail ID: ${featuredMediaId}`);
        } catch (e) {
          this.logger.warn(`[Job ${jobId}] Không thể upload Thumbnail: ${post.thumbnail}`);
        }
      }

      // 3. Xử lý nội dung HTML bằng Cheerio (Xóa liên hệ rác & Xử lý ảnh)
      const $ = cheerio.load(newContent, null, false);
      
      // --- Xóa các đoạn thông tin liên hệ rác ---
      $('p, div, li, span, h1, h2, h3, h4, h5, h6').each((_, el) => {
        const text = $(el).text().toLowerCase().replace(/\s+/g, '');
        // Chỉ xóa nếu đoạn text ngắn (< 400 ký tự) để tránh xóa nhầm nội dung chính
        if (text.length > 400) return;

        const isSpam = 
          text.includes('facebook:máycôngnghiệp') ||
          text.includes('địachỉ:58/11') ||
          text.includes('0396906609') ||
          text.includes('quangminhgroup.hcm@gmail.com') ||
          text.includes('đăngkýnhậntưvấn') ||
          text.includes('liênhệtưvấnmáycôngnghiệp');

        if (isSpam) {
           $(el).remove();
        }
      });

      const sourceUrl = this.configService.get<string>('SOURCE_URL');
      const wpUrl = this.configService.get<string>('WP_URL');
      const sourceDomain = sourceUrl ? new URL(sourceUrl).hostname : 'maycongnghiepquangminh.com';
      const destDomain = wpUrl ? new URL(wpUrl).hostname : 'phugiagiocha.vn';

      // --- Xóa liên kết (link) nội bộ trỏ về trang cũ ---
      $('a').each((_, el) => {
        const href = $(el).attr('href') || '';
        // Nếu link trỏ về trang nguồn hoặc là link tương đối, gỡ bỏ thẻ a (chỉ giữ lại chữ)
        if (href.includes(sourceDomain) || href.startsWith('/')) {
          const innerHtml = $(el).html();
          $(el).replaceWith(innerHtml || '');
        }
      });

      // --- Tải & Upload Ảnh Trong Nội Dung ---
      const imgElements = $('img').toArray();

      if (imgElements.length > 0) {
        this.logger.log(`[Job ${jobId}] Bắt đầu upload ${imgElements.length} ảnh nội dung...`);
        for (const el of imgElements) {
          let imgUrl = $(el).attr('src');
          // Bỏ qua ảnh base64 hoặc ảnh đã thuộc về server đích
          if (!imgUrl || imgUrl.startsWith('data:') || imgUrl.includes(destDomain)) continue;
          
          try {
            const uploadedImg = await this.wpPushPort.uploadImage(imgUrl);
            // Ghi đè src bằng URL mới đã upload
            $(el).attr('src', uploadedImg.url);
            
            // Xoá bỏ thuộc tính srcset/sizes để tránh load nhầm ảnh cũ responsive
            $(el).removeAttr('srcset');
            $(el).removeAttr('sizes');
          } catch (e) {
            this.logger.warn(`[Job ${jobId}] Lỗi upload ảnh nội dung: ${imgUrl}`);
          }
        }
      }
      
      // Lưu lại HTML mới sau khi đã dọn rác và thay link ảnh
      newContent = $.html();

      // 4. Đồng bộ danh mục (Category)
      const categoryIds: number[] = [];
      if (post.categoryNames && post.categoryNames.length > 0) {
        for (const catName of post.categoryNames) {
          try {
            const catId = await this.wpPushPort.createOrGetCategory(catName);
            categoryIds.push(catId);
          } catch (e) {
            this.logger.warn(`[Job ${jobId}] Lỗi tạo/lấy danh mục: ${catName}`);
          }
        }
      }

      // 5. Đồng bộ Thẻ (Tags)
      const tagIds: number[] = [];
      if (post.tagNames && post.tagNames.length > 0) {
        for (const tagName of post.tagNames) {
          try {
            const tagId = await this.wpPushPort.createOrGetTag(tagName);
            tagIds.push(tagId);
          } catch (e) {
            this.logger.warn(`[Job ${jobId}] Lỗi tạo/lấy thẻ (tag): ${tagName}`);
          }
        }
      }

      // 6. Xử lý từ khoá SEO (Tách nhiều từ khoá cho Rank Math)
      let seoKeywords = post.focusKeyword || '';
      if (!seoKeywords) {
        // Tận dụng Tags và Category để làm chuỗi từ khóa SEO (ngăn cách bằng dấu phẩy)
        const keywordArray: string[] = [];
        if (post.tagNames && post.tagNames.length > 0) {
          keywordArray.push(...post.tagNames);
        }
        if (post.categoryNames && post.categoryNames.length > 0) {
          keywordArray.push(...post.categoryNames);
        }
        
        if (keywordArray.length > 0) {
          // Lấy tối đa 5 từ khóa (Rank Math khuyên dùng tối đa 5 keyword)
          seoKeywords = keywordArray.slice(0, 5).join(', ');
        } else {
          // Nếu không có cả tag lẫn category thì lấy title
          seoKeywords = aiResult.newTitle;
        }
      }

      // 7. Đẩy bài viết cùng với Meta SEO Rank Math
      const seoData = {
        title: aiResult.seoTitle,
        description: aiResult.seoDescription,
        focusKeyword: seoKeywords, 
      };

      const pushedResult = await this.wpPushPort.pushPost(aiResult.newTitle, newContent, 'publish', featuredMediaId, seoData, categoryIds, tagIds);
      this.logger.log(`[Job ${jobId}] Push bài thành công: ${aiResult.newTitle} (ID: ${pushedResult.id})`);
    } catch (error) {
      this.logger.error(`[Job ${jobId}] Lỗi xử lý bài viết ${post.title}`, error.message);
      throw error;
    }
  }
}
