import { Injectable, Logger } from '@nestjs/common';
import { CrawlerPort } from '../ports/crawler.port';
import { QueuePort } from '../ports/queue.port';

@Injectable()
export class TriggerSyncByIdUseCase {
  private readonly logger = new Logger(TriggerSyncByIdUseCase.name);

  constructor(
    private readonly crawlerPort: CrawlerPort,
    private readonly queuePort: QueuePort,
  ) {}

  async execute(id: number) {
    this.logger.log(`Đang cào dữ liệu cho bài viết ID: \${id}`);
    const post = await this.crawlerPort.crawlPostById(id);
    
    if (!post) {
      return { success: false, message: 'Không tìm thấy bài viết.' };
    }

    await this.queuePort.addSyncPostJob(post, 0);

    return {
      success: true,
      message: `Đã cào bài viết \${post.title} và đưa vào Queue để xử lý.`,
    };
  }
}
