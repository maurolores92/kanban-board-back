import { Controller, Get, Put, Query } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { IdParam } from '../../common/id-param'
import type { AuthUser } from '../auth/auth-user'
import { CurrentUser } from '../auth/auth.decorators'
import { ListNotificationsDto } from './notifications.dto'
import { NotificationsService } from './notifications.service'

@ApiTags('Notificaciones')
@ApiBearerAuth()
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get('me')
  findMine(@Query() { status }: ListNotificationsDto, @CurrentUser() user: AuthUser) {
    return this.notifications.findMine(user, status)
  }

  @Put('me/read-all')
  markAllAsRead(@CurrentUser() user: AuthUser) {
    return this.notifications.markAllAsRead(user)
  }

  @Put(':id/read')
  markAsRead(@IdParam() id: number, @CurrentUser() user: AuthUser) {
    return this.notifications.markAsRead(id, user)
  }
}
