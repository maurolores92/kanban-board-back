import { IsIn, IsOptional } from 'class-validator'

const STATUSES = ['all', 'read', 'unread'] as const
export type NotificationStatus = (typeof STATUSES)[number]

export class ListNotificationsDto {
  @IsOptional()
  @IsIn(STATUSES)
  status?: NotificationStatus
}
