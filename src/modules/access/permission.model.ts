import { Column, DataType, Model, Table } from 'sequelize-typescript'

@Table
export class Permission extends Model {
  declare id: number

  @Column(DataType.STRING)
  declare name: string

  @Column(DataType.STRING)
  declare slug: string

  @Column(DataType.STRING)
  declare description: string | null

  @Column(DataType.ENUM('page', 'component', 'action'))
  declare type: 'page' | 'component' | 'action'

  /** Página o recurso al que aplica. */
  @Column(DataType.STRING)
  declare resource: string | null
}
