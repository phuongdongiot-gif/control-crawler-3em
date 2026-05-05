import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { GeminiAiAdapter } from './adapters/ai/gemini-ai.adapter';
import { WpPushAdapter } from './adapters/wp/wp-push.adapter';
import { WpCrawlerAdapter } from './adapters/wp/wp-crawler.adapter';
import { MemoryQueueAdapter } from './adapters/queue/memory-queue.adapter';
import { AiPort } from '../core/application/ports/ai.port';
import { WpPushPort } from '../core/application/ports/wp-push.port';
import { CrawlerPort } from '../core/application/ports/crawler.port';
import { QueuePort } from '../core/application/ports/queue.port';

@Module({
  imports: [
    HttpModule.register({ timeout: 10000, maxRedirects: 5 }),
  ],
  providers: [
    { provide: AiPort, useClass: GeminiAiAdapter },
    { provide: WpPushPort, useClass: WpPushAdapter },
    { provide: CrawlerPort, useClass: WpCrawlerAdapter },
    { provide: QueuePort, useClass: MemoryQueueAdapter },
  ],
  exports: [AiPort, WpPushPort, CrawlerPort, QueuePort],
})
export class InfrastructureModule {}
