import { Module } from '@nestjs/common'
import { AiModule } from '../../ai/ai.module'
import { RealtimeModule } from '../../realtime/realtime.module'
import { BoardsController } from './boards.controller'
import { BoardsService } from './boards.service'

@Module({
  imports: [AiModule, RealtimeModule],
  controllers: [BoardsController],
  providers: [BoardsService],
  exports: [BoardsService]
})
export class BoardsModule {}
