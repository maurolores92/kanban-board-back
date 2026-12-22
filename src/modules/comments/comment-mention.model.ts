import { BelongsTo, Column, DataType, ForeignKey, Model, Table } from 'sequelize-typescript'
import type { Relation } from '../../database/relation'
import { Users } from '../users/user.model'
import { TaskComment } from './comment.model'

@Table
export class TaskCommentMention extends Model {
  declare id: number

  @ForeignKey(() => TaskComment)
  @Column(DataType.INTEGER)
  declare commentId: number

  @ForeignKey(() => Users)
  @Column(DataType.INTEGER)
  declare mentionedUserId: number

  @BelongsTo(() => Users, 'mentionedUserId')
  declare mentionedUser?: Relation<Users>

  @Column(DataType.INTEGER)
  declare mentionedByUserId: number | null

  @Column(DataType.INTEGER)
  declare tenantId: number
}
