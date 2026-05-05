import { Controller, Post, Get, Param, HttpCode, HttpStatus, ParseIntPipe } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam } from '@nestjs/swagger';
import { TriggerSyncUseCase } from '../../core/application/use-cases/trigger-sync.use-case';
import { TriggerSyncByIdUseCase } from '../../core/application/use-cases/trigger-sync-by-id.use-case';
import { QueuePort } from '../../core/application/ports/queue.port';

@ApiTags('sync')
@Controller('sync')
export class SyncController {
  constructor(
    private readonly triggerSyncUseCase: TriggerSyncUseCase,
    private readonly triggerSyncByIdUseCase: TriggerSyncByIdUseCase,
    private readonly queuePort: QueuePort
  ) {}

  @Post('/')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cào TẤT CẢ -> Đẩy vào RAM Queue -> AI -> WP Push' })
  @ApiResponse({ status: 200, description: 'Đã đẩy luồng vào Queue nền.' })
  async triggerSync() {
    return this.triggerSyncUseCase.execute();
  }

  @Post('/:id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cào MỘT BÀI theo ID -> Đẩy vào RAM Queue -> AI -> WP Push' })
  @ApiParam({ name: 'id', description: 'ID của bài viết trên trang gốc WordPress' })
  @ApiResponse({ status: 200, description: 'Đã đẩy luồng của bài viết vào Queue nền.' })
  async triggerSyncById(@Param('id', ParseIntPipe) id: number) {
    return this.triggerSyncByIdUseCase.execute(id);
  }

  @Get('queue')
  @ApiOperation({ summary: 'Kiểm tra trạng thái hàng đợi (Queue Status)' })
  @ApiResponse({ status: 200, description: 'Trả về thông tin hàng đợi đang xử lý.' })
  getQueueStatus() {
    return this.queuePort.getQueueStatus();
  }
}
