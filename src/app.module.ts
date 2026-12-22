import { Module } from '@nestjs/common'
import { APP_FILTER, APP_GUARD } from '@nestjs/core'
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler'
import { DatabaseExceptionFilter } from './common/database-exception.filter'
import { ConfigModule } from './config/config.module'
import { ENV, type Env } from './config/env'
import { DatabaseModule } from './database/database.module'
import { AccessGuard } from './modules/auth/access.guard'
import { AuthModule } from './modules/auth/auth.module'
import { BoardsModule } from './modules/boards/boards.module'
import { ColumnsModule } from './modules/columns/columns.module'
import { CommentsModule } from './modules/comments/comments.module'
import { HealthController } from './modules/health/health.controller'
import { NotificationsModule } from './modules/notifications/notifications.module'
import { RolesModule } from './modules/roles/roles.module'
import { TasksModule } from './modules/tasks/tasks.module'
import { UsersModule } from './modules/users/users.module'

@Module({
  imports: [
    ConfigModule,
    DatabaseModule,
    ThrottlerModule.forRootAsync({
      inject: [ENV],
      useFactory: (env: Env) => ({
        throttlers: [{ limit: 300, ttl: 60_000 }],
        errorMessage: 'Demasiados pedidos seguidos. Esperá un minuto y probá de nuevo.',
        skipIf: () => env.NODE_ENV === 'test'
      })
    }),
    AuthModule,
    UsersModule,
    RolesModule,
    BoardsModule,
    ColumnsModule,
    TasksModule,
    CommentsModule,
    NotificationsModule
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: AccessGuard },
    { provide: APP_FILTER, useClass: DatabaseExceptionFilter }
  ]
})
export class AppModule {}
