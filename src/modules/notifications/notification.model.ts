import { Column, DataType, Model, Table } from 'sequelize-typescript'

export type NotificationType = 'mention' | 'task_assigned' | 'task_unassigned'

@Table
export class Notification extends Model {
  declare id: number

  @Column(DataType.INTEGER)
  declare userId: number

  @Column(DataType.INTEGER)
  declare tenantId: number

  @Column(DataType.STRING)
  declare type: NotificationType

  @Column(DataType.STRING)
  declare title: string

  @Column(DataType.TEXT)
  declare message: string

  /** Datos para abrir la tarea desde la notificación. */
  @Column(DataType.JSONB)
  declare data: Record<string, unknown> | null

  @Column({ type: DataType.BOOLEAN, defaultValue: false })
  declare isRead: boolean

  @Column(DataType.DATE)
  declare readAt: Date | null

  @Column(DataType.INTEGER)
  declare createdByUserId: number | null
}
