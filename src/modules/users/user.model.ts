import { BelongsTo, Column, DataType, DefaultScope, ForeignKey, Model, Scopes, Table } from 'sequelize-typescript'
import type { Relation } from '../../database/relation'
import { Role } from '../roles/role.model'

/** Datos de una persona que se pueden mostrar al resto de su equipo. */
export const PERSON_ATTRIBUTES = ['id', 'name', 'lastName', 'email']

@DefaultScope(() => ({ attributes: { exclude: ['password', 'passwordChangedAt'] } }))
@Scopes(() => ({ withPassword: {} }))
@Table
export class Users extends Model {
  declare id: number

  @Column(DataType.STRING)
  declare name: string

  @Column(DataType.STRING)
  declare lastName: string

  @Column(DataType.STRING)
  declare email: string

  @Column(DataType.STRING)
  declare phone: string | null

  /** Hash de bcrypt. Solo se lee con el scope `withPassword`. */
  @Column(DataType.STRING)
  declare password: string

  @Column(DataType.DATE)
  declare passwordChangedAt: Date | null

  /** Dueño de un equipo. El resto de las personas son miembros. */
  @Column({ type: DataType.BOOLEAN, defaultValue: false })
  declare isAdmin: boolean

  @ForeignKey(() => Role)
  @Column(DataType.INTEGER)
  declare roleId: number | null

  @BelongsTo(() => Role)
  declare role?: Relation<Role> | null

  /** Equipo al que pertenece un miembro. */
  @Column(DataType.INTEGER)
  declare createdByAdminId: number | null

  @Column(DataType.DATE)
  declare lastLoginAt: Date | null
}
