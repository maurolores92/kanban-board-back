import { Column, DataType, HasMany, Model, Table } from 'sequelize-typescript'
import type { Relation } from '../../database/relation'
import { BoardColumn } from '../columns/column.model'

@Table
export class Board extends Model {
  declare id: number

  @Column(DataType.STRING)
  declare name: string

  @Column(DataType.INTEGER)
  declare position: number

  @Column(DataType.INTEGER)
  declare tenantId: number

  @Column(DataType.INTEGER)
  declare createdBy: number | null

  @HasMany(() => BoardColumn, 'boardId')
  declare columns?: Relation<BoardColumn[]>
}
