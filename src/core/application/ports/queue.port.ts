import { PostEntity } from '../../domain/entities/post.entity';

export abstract class QueuePort {
  abstract addSyncPostJob(post: PostEntity, delayMs?: number): Promise<void>;
  abstract onJob(handler: (post: PostEntity, jobId: string) => Promise<void>): void;
  abstract getQueueStatus(): any;
}
