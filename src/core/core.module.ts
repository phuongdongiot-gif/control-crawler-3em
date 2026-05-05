import { Module } from '@nestjs/common';
import { TriggerSyncByIdUseCase } from './application/use-cases/trigger-sync-by-id.use-case';
import { TriggerSyncUseCase } from './application/use-cases/trigger-sync.use-case';
import { ProcessSyncPostUseCase } from './application/use-cases/process-sync-post.use-case';
import { InfrastructureModule } from '../infrastructure/infrastructure.module';

@Module({
  imports: [InfrastructureModule],
  providers: [TriggerSyncUseCase, TriggerSyncByIdUseCase, ProcessSyncPostUseCase],
  exports: [TriggerSyncUseCase, TriggerSyncByIdUseCase, ProcessSyncPostUseCase],
})
export class CoreModule {}
