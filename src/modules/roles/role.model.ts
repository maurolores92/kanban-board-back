import { BelongsToMany, Column, DataType, Model, Table } from 'sequelize-typescript'
import type { Relation } from '../../database/relation'
import { Permission } from '../access/permission.model'
import { RolePermission } from '../access/role-permission.model'

@Table
export class Role extends Model {
  declare id: number

  @Column(DataType.STRING)
  declare name: string

  @Column(DataType.STRING)
  declare slug: string

  @Column(DataType.STRING)
  declare color: string | null

  /** `null` en los roles globales; en los personalizados, el equipo que lo creó. */
  @Column(DataType.INTEGER)
  declare userId: number | null

  @BelongsToMany(() => Permission, () => RolePermission)
  declare permissions?: Relation<Permission[]>
}
