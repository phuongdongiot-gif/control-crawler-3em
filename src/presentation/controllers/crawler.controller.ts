import { Controller, Post, Get, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { CrawlerPort } from '../../core/application/ports/crawler.port';

@ApiTags('wp-crawler')
@Controller('wp-crawler')
export class CrawlerController {
  constructor(private readonly crawlerPort: CrawlerPort) {}

  @Post('trigger')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Chỉ cào dữ liệu (không sync qua AI/WP)' })
  @ApiResponse({ status: 200, description: 'Crawl hoàn tất.' })
  async triggerCrawl() {
    const result = await this.crawlerPort.crawlAllPosts();
    return {
      success: true,
      message: 'Crawl toàn bộ dữ liệu thành công',
      totalCrawled: result.length,
    };
  }

  @Get('data')
  @ApiOperation({ summary: 'Lấy toàn bộ dữ liệu đã được crawl về' })
  @ApiResponse({ status: 200, description: 'Trả về mảng dữ liệu bài viết.' })
  getCrawledData() {
    const data = this.crawlerPort.getCrawledData();
    return {
      success: true,
      total: data.length,
      data: data,
    };
  }
}
