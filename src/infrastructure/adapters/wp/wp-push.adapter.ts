import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
const sharp = require('sharp');
import { WpPushPort } from '../../../core/application/ports/wp-push.port';

@Injectable()
export class WpPushAdapter implements WpPushPort {
  private readonly logger = new Logger(WpPushAdapter.name);
  
  constructor(
    private configService: ConfigService,
    private httpService: HttpService
  ) {}

  async uploadImage(imageUrl: string): Promise<{ id: number; url: string }> {
    try {
      let validUrl = imageUrl;
      
      const sourceUrl = this.configService.get<string>('SOURCE_URL');
      if (!sourceUrl) throw new Error('Cấu hình thiếu SOURCE_URL trong file .env');

      if (validUrl.startsWith('//')) {
        validUrl = 'https:' + validUrl;
      } else if (!validUrl.startsWith('http')) {
        validUrl = validUrl.startsWith('/') 
          ? sourceUrl + validUrl 
          : sourceUrl + '/' + validUrl;
      }

      this.logger.log(`Tải ảnh từ: ${validUrl}`);
      const imageRes = await firstValueFrom(
        this.httpService.get(validUrl, { 
          responseType: 'arraybuffer', 
          timeout: 15000,
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'Accept': 'image/webp,image/apng,image/*,*/*;q=0.8',
            'Accept-Language': 'vi-VN,vi;q=0.9,en-US;q=0.8,en;q=0.7',
            'Referer': `${sourceUrl}/`,
            'Sec-Ch-Ua': '"Not_A Brand";v="8", "Chromium";v="120", "Google Chrome";v="120"',
            'Sec-Ch-Ua-Mobile': '?0',
            'Sec-Ch-Ua-Platform': '"Windows"',
            'Sec-Fetch-Dest': 'image',
            'Sec-Fetch-Mode': 'no-cors',
            'Sec-Fetch-Site': 'same-site'
          }
        })
      );
      let buffer = Buffer.from(imageRes.data);

      // 2. Chặn lỗi tải trúng trang HTML (Lỗi 404/Redirect của source)
      const bufferHeader = buffer.toString('utf-8', 0, 20).toLowerCase();
      if (bufferHeader.includes('<!doctype') || bufferHeader.includes('<html')) {
        throw new Error('URL tải về là trang HTML, không phải hình ảnh hợp lệ.');
      }

      // 3. Sử dụng Sharp tối ưu hoá hình ảnh (Resize & nén WebP)
      try {
        buffer = await sharp(buffer)
          .resize({ width: 1000, withoutEnlargement: true }) // Không cho ảnh vượt quá 1000px chiều ngang
          .webp({ quality: 80 }) // Chuyển đổi siêu nhẹ
          .toBuffer();
      } catch (sharpError) {
        throw new Error(`Sharp không xử lý được file này: ${sharpError.message}`);
      }

      // 4. Định dạng lại tên file
      let filename = validUrl.split('/').pop() || 'image';
      if (filename.includes('?')) filename = filename.split('?')[0];
      // Đổi đuôi thành .webp
      filename = filename.replace(/\.(png|jpe?g|gif|svg|webp)$/i, '') + '.webp';
      const mimeType = 'image/webp';

      const wpUrl = this.configService.get<string>('WP_URL');
      if (!wpUrl) throw new Error('Cấu hình thiếu WP_URL');

      const auth = Buffer.from(`${this.configService.get('WP_USERNAME')}:${this.configService.get('WP_APP_PASSWORD')}`).toString('base64');

      this.logger.log(`Đang đẩy WebP lên WP Media: ${filename}`);
      const response = await firstValueFrom(
        this.httpService.post(`${wpUrl}/wp-json/wp/v2/media`, buffer, {
          headers: {
            Authorization: `Basic ${auth}`,
            'Content-Type': mimeType,
            'Content-Disposition': `attachment; filename="${filename}"`,
          },
        })
      );
      return { id: response.data.id, url: response.data.source_url };
    } catch (error) {
      this.logger.warn(`Bỏ qua ảnh lỗi (${imageUrl}): ${error.message}`);
      throw error;
    }
  }

  async createOrGetCategory(name: string): Promise<number> {
    try {
      const wpUrl = this.configService.get<string>('WP_URL');
      if (!wpUrl) throw new Error('Cấu hình thiếu WP_URL');

      const auth = Buffer.from(`${this.configService.get('WP_USERNAME')}:${this.configService.get('WP_APP_PASSWORD')}`).toString('base64');
      
      const payload = { name };

      const response = await firstValueFrom(
        this.httpService.post(`${wpUrl}/wp-json/wp/v2/categories`, payload, {
          headers: {
            'Authorization': `Basic ${auth}`,
            'Content-Type': 'application/json',
          },
        })
      );
      
      this.logger.log(`Tạo category thành công: ${name} (ID: ${response.data.id})`);
      return response.data.id;
    } catch (error) {
      if (error.response?.data?.code === 'term_exists') {
        const existingId = error.response.data.data.term_id;
        this.logger.log(`Category đã tồn tại: ${name} (ID: ${existingId})`);
        return existingId;
      }
      this.logger.error(`Lỗi tạo category ${name}:`, error.response?.data || error.message);
      throw error;
    }
  }

  async createOrGetTag(name: string): Promise<number> {
    try {
      const wpUrl = this.configService.get<string>('WP_URL');
      if (!wpUrl) throw new Error('Cấu hình thiếu WP_URL');

      const auth = Buffer.from(`${this.configService.get('WP_USERNAME')}:${this.configService.get('WP_APP_PASSWORD')}`).toString('base64');
      
      const payload = { name };

      const response = await firstValueFrom(
        this.httpService.post(`${wpUrl}/wp-json/wp/v2/tags`, payload, {
          headers: {
            'Authorization': `Basic ${auth}`,
            'Content-Type': 'application/json',
          },
        })
      );
      
      this.logger.log(`Tạo tag thành công: ${name} (ID: ${response.data.id})`);
      return response.data.id;
    } catch (error) {
      if (error.response?.data?.code === 'term_exists') {
        const existingId = error.response.data.data.term_id;
        this.logger.log(`Tag đã tồn tại: ${name} (ID: ${existingId})`);
        return existingId;
      }
      this.logger.error(`Lỗi tạo tag ${name}:`, error.response?.data || error.message);
      throw error;
    }
  }

  async pushPost(title: string, content: string, status: string = 'draft', featuredMediaId?: number, seoData?: any, categoryIds?: number[], tagIds?: number[]): Promise<any> {
    try {
      const wpUrl = this.configService.get<string>('WP_URL');
      if (!wpUrl) throw new Error('Cấu hình thiếu WP_URL');

      const auth = Buffer.from(`${this.configService.get('WP_USERNAME')}:${this.configService.get('WP_APP_PASSWORD')}`).toString('base64');
      
      const payload: any = { title, content, status };
      if (featuredMediaId) {
        payload.featured_media = featuredMediaId;
      }
      if (seoData) {
        payload.meta = {
          rank_math_title: seoData.title || title,
          rank_math_description: seoData.description || '',
          rank_math_focus_keyword: seoData.focusKeyword || '',
        };
      }
      if (categoryIds && categoryIds.length > 0) {
        payload.categories = categoryIds;
      }
      if (tagIds && tagIds.length > 0) {
        payload.tags = tagIds;
      }

      const response = await firstValueFrom(
        this.httpService.post(`${wpUrl}/wp-json/wp/v2/posts`, payload, {
          headers: {
            'Authorization': `Basic ${auth}`,
            'Content-Type': 'application/json',
          },
        })
      );
      
      return response.data;
    } catch (error) {
      this.logger.error('Lỗi khi push lên WordPress:', error.response?.data || error.message);
      throw error;
    }
  }
}
