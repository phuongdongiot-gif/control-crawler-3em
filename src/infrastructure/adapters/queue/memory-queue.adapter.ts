import { Injectable, Logger } from '@nestjs/common';
import { QueuePort } from '../../../core/application/ports/queue.port';
import { PostEntity } from '../../../core/domain/entities/post.entity';

@Injectable()
export class MemoryQueueAdapter implements QueuePort {
  private readonly logger = new Logger(MemoryQueueAdapter.name);
  private queue: { post: PostEntity, id: string }[] = [];
  private isProcessing = false;
  private handler: (post: PostEntity, jobId: string) => Promise<void>;
  private jobIdCounter = 0;

  async addSyncPostJob(post: PostEntity, delayMs: number): Promise<void> {
    this.jobIdCounter++;
    const id = this.jobIdCounter.toString();
    this.queue.push({ post, id });
    this.logger.log(`[MemoryQueue] Nhận job \${id} vào RAM: \${post.title}`);
    this.processNext();
  }

  onJob(handler: (post: PostEntity, jobId: string) => Promise<void>): void {
    this.handler = handler;
    this.processNext();
  }

  private async processNext() {
    if (this.isProcessing || this.queue.length === 0 || !this.handler) return;
    
    this.isProcessing = true;
    while (this.queue.length > 0) {
      const job = this.queue.shift();
      if (!job) break;

      try {
        await this.handler(job.post, job.id);
      } catch (err) {
        this.logger.error(`[MemoryQueue] Job \${job.id} thất bại!`, err.message);
      }

      // Khoảng nghỉ 5s bắt buộc giữa các bài viết để chống rate limit (WP/AI)
      await new Promise(res => setTimeout(res, 5000));
    }
    this.logger.log('[MemoryQueue] Hàng đợi trống. Đã xử lý xong toàn bộ job.');
    this.isProcessing = false;
  }

  getQueueStatus() {
    return {
      isProcessing: this.isProcessing,
      jobsInQueue: this.queue.length,
      nextJob: this.queue.length > 0 ? this.queue[0].post.title : null,
      totalJobsAdded: this.jobIdCounter,
    };
  }
}
