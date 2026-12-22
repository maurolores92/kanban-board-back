import { Column, DataType, ForeignKey, Model, Table } from 'sequelize-typescript'
import { Role } from '../roles/role.model'
import { Permission } from './permission.model'

@Table({ timestamps: false })
export class RolePermission extends Model {
  @ForeignKey(() => Role)
  @Column({ type: DataType.INTEGER, primaryKey: true })
  declare roleId: number

  @ForeignKey(() => Permission)
  @Column({ type: DataType.INTEGER, primaryKey: true })
  declare permissionId: number
}
