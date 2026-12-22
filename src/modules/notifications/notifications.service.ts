import { Injectable, NotFoundException } from '@nestjs/common'
import { InjectModel } from '@nestjs/sequelize'
import { RealtimeGateway } from '../../realtime/realtime.gateway'
import type { AuthUser } from '../auth/auth-user'
import { Notification, type NotificationType } from './notification.model'
import type { NotificationStatus } from './notifications.dto'

type NewNotification = {
  userId: number
  tenantId: number
  type: NotificationType
  title: string
  message: string
  createdByUserId: number
  data: { boardId: number; taskId: number; taskName: string } & Record<string, unknown>
}

const MAX_RESULTS = 200

@Injectable()
export class NotificationsService {
  constructor(
    @InjectModel(Notification) private readonly notifications: typeof Notification,
    private readonly realtime: RealtimeGateway
  ) {}

  async create(input: NewNotification) {
    const { id, title } = await this.notifications.create(input)
    this.realtime.notifyUser(input.userId, { id, title })
  }

  findMine({ id }: AuthUser, status: NotificationStatus = 'all') {
    return this.notifications.findAll({
      where: { userId: id, ...(status === 'all' ? {} : { isRead: status === 'read' }) },
      order: [
        ['isRead', 'ASC'],
        ['createdAt', 'DESC']
      ],
      limit: MAX_RESULTS
    })
  }

  async markAsRead(id: number, user: AuthUser) {
    const notification = await this.notifications.findOne({ where: { id, userId: user.id } })
    if (!notification) throw new NotFoundException('Notificación no encontrada')

    return notification.update({ isRead: true, readAt: notification.readAt ?? new Date() })
  }

  async markAllAsRead({ id }: AuthUser) {
    const [updated] = await this.notifications.update(
      { isRead: true, readAt: new Date() },
      { where: { userId: id, isRead: false } }
    )

    return { updated }
  }
}
