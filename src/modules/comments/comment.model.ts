import { BelongsTo, Column, DataType, ForeignKey, HasMany, Model, Table } from 'sequelize-typescript'
import type { Relation } from '../../database/relation'
import { Task } from '../tasks/task.model'
import { Users } from '../users/user.model'
import { TaskCommentMention } from './comment-mention.model'

@Table
export class TaskComment extends Model {
  declare id: number

  @ForeignKey(() => Task)
  @Column(DataType.INTEGER)
  declare taskId: number

  @Column(DataType.INTEGER)
  declare parentCommentId: number | null

  @Column(DataType.TEXT)
  declare content: string

  /** Se conserva el registro para no romper el hilo de respuestas. */
  @Column({ type: DataType.BOOLEAN, defaultValue: false })
  declare isDeleted: boolean

  @Column(DataType.DATE)
  declare deletedAt: Date | null

  @Column(DataType.INTEGER)
  declare deletedBy: number | null

  @Column(DataType.INTEGER)
  declare tenantId: number

  @ForeignKey(() => Users)
  @Column(DataType.INTEGER)
  declare createdBy: number | null

  @BelongsTo(() => Users, 'createdBy')
  declare author?: Relation<Users> | null

  @HasMany(() => TaskCommentMention, 'commentId')
  declare mentions?: Relation<TaskCommentMention[]>
}
