import { Module } from '@nestjs/common'
import { AiModule } from '../../ai/ai.module'
import { RealtimeModule } from '../../realtime/realtime.module'
import { BoardsModule } from '../boards/boards.module'
import { ColumnsController } from './columns.controller'
import { ColumnsService } from './columns.service'

@Module({
  imports: [AiModule, BoardsModule, RealtimeModule],
  controllers: [ColumnsController],
  providers: [ColumnsService],
  exports: [ColumnsService]
})
export class ColumnsModule {}
