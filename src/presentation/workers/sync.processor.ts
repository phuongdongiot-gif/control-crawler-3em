import { Injectable, OnModuleInit } from '@nestjs/common';
import { ProcessSyncPostUseCase } from '../../core/application/use-cases/process-sync-post.use-case';
import { QueuePort } from '../../core/application/ports/queue.port';

@Injectable()
export class SyncProcessor implements OnModuleInit {
  constructor(
    private readonly processSyncPostUseCase: ProcessSyncPostUseCase,
    private readonly queuePort: QueuePort
  ) {}

  onModuleInit() {
    this.queuePort.onJob(async (post, jobId) => {
      await this.processSyncPostUseCase.execute(post, jobId);
    });
  }
}
