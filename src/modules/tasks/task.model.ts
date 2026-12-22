import { BelongsTo, Column, DataType, ForeignKey, Model, Table } from 'sequelize-typescript'
import type { Relation } from '../../database/relation'
import { BoardColumn } from '../columns/column.model'
import { Users } from '../users/user.model'

export const PRIORITIES = ['low', 'medium', 'high'] as const
export type Priority = (typeof PRIORITIES)[number]

@Table
export class Task extends Model {
  declare id: number

  @Column(DataType.STRING)
  declare name: string

  @Column(DataType.TEXT)
  declare description: string | null

  @Column(DataType.INTEGER)
  declare position: number

  @Column(DataType.STRING(10))
  declare priority: Priority | null

  /** Fecha sin hora, con formato AAAA-MM-DD. */
  @Column(DataType.DATEONLY)
  declare dueDate: string | null

  @ForeignKey(() => BoardColumn)
  @Column(DataType.INTEGER)
  declare boardColumnId: number

  @BelongsTo(() => BoardColumn, 'boardColumnId')
  declare column?: Relation<BoardColumn>

  @Column(DataType.INTEGER)
  declare tenantId: number

  @ForeignKey(() => Users)
  @Column(DataType.INTEGER)
  declare assignedUserId: number | null

  @BelongsTo(() => Users, 'assignedUserId')
  declare assignedUser?: Relation<Users> | null

  @Column(DataType.INTEGER)
  declare createdBy: number | null
}
