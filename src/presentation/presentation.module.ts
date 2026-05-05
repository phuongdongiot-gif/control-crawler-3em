import { Module } from '@nestjs/common';
import { SyncController } from './controllers/sync.controller';
import { CrawlerController } from './controllers/crawler.controller';
import { SyncProcessor } from './workers/sync.processor';
import { CoreModule } from '../core/core.module';
import { InfrastructureModule } from '../infrastructure/infrastructure.module';

@Module({
  imports: [CoreModule, InfrastructureModule],
  controllers: [SyncController, CrawlerController],
  providers: [SyncProcessor],
})
export class PresentationModule {}
