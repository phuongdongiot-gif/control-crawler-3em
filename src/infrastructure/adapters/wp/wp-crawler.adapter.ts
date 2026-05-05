import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import * as cheerio from 'cheerio';
import { CrawlerPort } from '../../../core/application/ports/crawler.port';
import { PostEntity } from '../../../core/domain/entities/post.entity';

@Injectable()
export class WpCrawlerAdapter implements CrawlerPort {
  private readonly logger = new Logger(WpCrawlerAdapter.name);
  private readonly MAX_RETRIES = 3;
  private readonly RETRY_DELAY_MS = 3000;
  private readonly REQUEST_DELAY_MS = 2000;
  private crawledData: PostEntity[] = [];

  private getTargetUrl(): string {
    const sourceUrl = this.configService.get<string>('SOURCE_URL');
    if (!sourceUrl) throw new Error('Cấu hình thiếu SOURCE_URL trong file .env');
    return `${sourceUrl}/wp-json/wp/v2/posts`;
  }

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService
  ) {}

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  private extractImagesFromContent(htmlContent: string): string[] {
    if (!htmlContent) return [];
    try {
      const $ = cheerio.load(htmlContent);
      const images: string[] = [];
      $('img').each((_, el) => {
        const src = $(el).attr('src');
        if (src) images.push(src);
      });
      return images;
    } catch (e) {
      return [];
    }
  }

  private mapWpPostToDto(post: any): PostEntity {
    const originId = post.id;
    const title = post.title?.rendered || '';
    const slug = post.slug || '';
    const content = post.content?.rendered || '';
    const publishDate = post.date;

    let thumbnail = null;
    if (post._embedded && post._embedded['wp:featuredmedia'] && post._embedded['wp:featuredmedia'].length > 0) {
      thumbnail = post._embedded['wp:featuredmedia'][0]?.source_url || null;
    }

    let seoData: any = null;
    let focusKeyword = '';
    if (post.yoast_head_json) {
      seoData = post.yoast_head_json;
    } else if (post.rank_math_description || post.rank_math_title) {
      seoData = { title: post.rank_math_title, description: post.rank_math_description };
      focusKeyword = post.rank_math_focus_keyword || '';
    }

    const categoryNames: string[] = [];
    const tagNames: string[] = [];
    if (post._embedded && post._embedded['wp:term']) {
      // wp:term is an array of arrays (categories, tags, etc)
      const termsArray = post._embedded['wp:term'];
      for (const terms of termsArray) {
        for (const term of terms) {
          if (term.taxonomy === 'category') {
            categoryNames.push(term.name);
          } else if (term.taxonomy === 'post_tag') {
            tagNames.push(term.name);
          }
        }
      }
    }

    const contentImages = this.extractImagesFromContent(content);
    return { originId, title, slug, content, thumbnail, publishDate, seoData, contentImages, categoryNames, tagNames, focusKeyword };
  }

  async crawlPostById(id: number): Promise<PostEntity> {
    try {
      const url = `${this.getTargetUrl()}/${id}?_embed=1`;
      const response = await firstValueFrom(this.httpService.get(url, { timeout: 15000 }));
      return this.mapWpPostToDto(response.data);
    } catch (error) {
      this.logger.error(`Lỗi crawl bài viết ${id}:`, error.message);
      throw error;
    }
  }

  private async fetchPageWithRetry(page: number, perPage: number, retryCount = 0): Promise<{ data: any[], totalPages: number }> {
    try {
      const url = `${this.getTargetUrl()}?per_page=${perPage}&page=${page}&_embed=1`;
      const response = await firstValueFrom(this.httpService.get(url, { timeout: 15000 }));
      const totalPages = parseInt(response.headers['x-wp-totalpages'] as string, 10) || 1;
      return { data: response.data, totalPages };
    } catch (error) {
      if (retryCount < this.MAX_RETRIES) {
        await this.sleep(this.RETRY_DELAY_MS);
        return this.fetchPageWithRetry(page, perPage, retryCount + 1);
      }
      throw error;
    }
  }

  async crawlAllPosts(): Promise<PostEntity[]> {
    this.logger.log('Bắt đầu tiến trình crawl WordPress...');
    const perPage = 100;
    const allPosts: PostEntity[] = [];

    const firstPageResponse = await this.fetchPageWithRetry(1, perPage);
    const totalPages = firstPageResponse.totalPages;
    
    for (const post of firstPageResponse.data) {
      allPosts.push(this.mapWpPostToDto(post));
    }

    for (let currentPage = 2; currentPage <= totalPages; currentPage++) {
      await this.sleep(this.REQUEST_DELAY_MS);
      const pageResponse = await this.fetchPageWithRetry(currentPage, perPage);
      for (const post of pageResponse.data) {
        allPosts.push(this.mapWpPostToDto(post));
      }
    }

    this.crawledData = allPosts;
    return allPosts;
  }

  getCrawledData(): PostEntity[] {
    return this.crawledData;
  }
}
