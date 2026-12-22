import { Column, DataType, ForeignKey, HasMany, Model, Table } from 'sequelize-typescript'
import type { Relation } from '../../database/relation'
import { Board } from '../boards/board.model'
import { Task } from '../tasks/task.model'

@Table
export class BoardColumn extends Model {
  declare id: number

  @Column(DataType.STRING)
  declare name: string

  @Column(DataType.INTEGER)
  declare position: number

  @ForeignKey(() => Board)
  @Column(DataType.INTEGER)
  declare boardId: number

  @Column(DataType.INTEGER)
  declare tenantId: number

  @Column(DataType.INTEGER)
  declare createdBy: number | null

  @HasMany(() => Task, 'boardColumnId')
  declare tasks?: Relation<Task[]>
}
