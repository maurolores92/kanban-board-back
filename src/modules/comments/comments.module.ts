import { Module } from '@nestjs/common'
import { ColumnsModule } from '../columns/columns.module'
import { NotificationsModule } from '../notifications/notifications.module'
import { TasksModule } from '../tasks/tasks.module'
import { UsersModule } from '../users/users.module'
import { CommentsController } from './comments.controller'
import { CommentsService } from './comments.service'

@Module({
  imports: [ColumnsModule, NotificationsModule, TasksModule, UsersModule],
  controllers: [CommentsController],
  providers: [CommentsService]
})
export class CommentsModule {}
