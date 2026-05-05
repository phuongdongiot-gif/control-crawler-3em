import { NestFactory } from '@nestjs/core';
import { AppModule } from './src/app.module';
import { TriggerSyncByIdUseCase } from './src/core/application/use-cases/trigger-sync-by-id.use-case';

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(AppModule);
  const useCase = app.get(TriggerSyncByIdUseCase);
  
  console.log('Bắt đầu test cào bài ID 7934...');
  await useCase.execute(7934);
  
  // Đợi queue xử lý (tối đa 40s)
  console.log('Đang chờ Queue xử lý...');
  await new Promise(resolve => setTimeout(resolve, 40000));
  await app.close();
}
bootstrap().catch(console.error);
