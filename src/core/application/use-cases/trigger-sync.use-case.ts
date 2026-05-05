import { Injectable, Logger } from '@nestjs/common';
import { CrawlerPort } from '../ports/crawler.port';
import { QueuePort } from '../ports/queue.port';

@Injectable()
export class TriggerSyncUseCase {
  private readonly logger = new Logger(TriggerSyncUseCase.name);

  constructor(
    private readonly crawlerPort: CrawlerPort,
    private readonly queuePort: QueuePort,
  ) {}

  async execute() {
    const posts = await this.crawlerPort.crawlAllPosts();
    if (!posts || posts.length === 0) {
      return { success: false, message: 'Không có bài viết nào để đồng bộ.' };
    }

    this.logger.log(`Đã cào được ${posts.length} bài viết. Đang đẩy vào hàng đợi Bull...`);

    for (let i = 0; i < posts.length; i++) {
      await this.queuePort.addSyncPostJob(posts[i], i * 5000);
    }

    return {
      success: true,
      message: `Tiến trình Crawl thành công. Đã đưa ${posts.length} bài viết vào Bull Queue (chạy nền theo kiến trúc Clean Architecture).`
    };
  }
}
