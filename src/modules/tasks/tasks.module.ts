import { Module } from '@nestjs/common'
import { AiModule } from '../../ai/ai.module'
import { RealtimeModule } from '../../realtime/realtime.module'
import { ColumnsModule } from '../columns/columns.module'
import { NotificationsModule } from '../notifications/notifications.module'
import { UsersModule } from '../users/users.module'
import { TasksController } from './tasks.controller'
import { TasksService } from './tasks.service'

@Module({
  imports: [AiModule, ColumnsModule, NotificationsModule, RealtimeModule, UsersModule],
  controllers: [TasksController],
  providers: [TasksService],
  exports: [TasksService]
})
export class TasksModule {}
