import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException
} from '@nestjs/common'
import { InjectModel } from '@nestjs/sequelize'
import { Op } from 'sequelize'
import { Sequelize } from 'sequelize-typescript'
import { MEMBER_ROLE, OWNER_ROLE } from '../access/access.catalog'
import { Permission } from '../access/permission.model'
import { RolePermission } from '../access/role-permission.model'
import type { AuthUser } from '../auth/auth-user'
import { Role } from './role.model'
import type { AssignPermissionsDto, CreateRoleDto, UpdateRoleDto } from './roles.dto'

const RESERVED_SLUGS = [OWNER_ROLE, MEMBER_ROLE, 'superadmin']
const WITH_PERMISSIONS = [{ model: Permission, through: { attributes: [] } }]

@Injectable()
export class RolesService {
  constructor(
    @InjectModel(Role) private readonly roles: typeof Role,
    @InjectModel(Permission) private readonly permissions: typeof Permission,
    @InjectModel(RolePermission) private readonly rolePermissions: typeof RolePermission,
    private readonly sequelize: Sequelize
  ) {}

  findGlobal() {
    return this.roles.findAll({ where: { userId: null, slug: [OWNER_ROLE, MEMBER_ROLE] }, order: [['id', 'ASC']] })
  }

  findCustom({ tenantId }: AuthUser) {
    return this.roles.findAll({ where: { userId: tenantId }, order: [['id', 'ASC']] })
  }

  /** Roles que puede tener un miembro: el global de usuario y los propios del equipo. */
  findForMembers({ tenantId }: AuthUser) {
    return this.roles.findAll({
      where: { [Op.or]: [{ userId: null, slug: MEMBER_ROLE }, { userId: tenantId }] },
      order: [['id', 'ASC']]
    })
  }

  async create(input: CreateRoleDto, user: AuthUser) {
    await this.assertSlugIsFree(input.slug, user)

    return this.roles.create({ ...input, userId: user.tenantId })
  }

  async update(id: number, input: UpdateRoleDto, user: AuthUser) {
    const role = await this.findOwn(id, user)
    if (input.slug && input.slug !== role.slug) await this.assertSlugIsFree(input.slug, user)

    return role.update(input)
  }

  /** Quienes tenían el rol quedan sin rol, y por lo tanto sin permisos. */
  async remove(id: number, user: AuthUser) {
    await (await this.findOwn(id, user)).destroy()
  }

  findAllPermissions() {
    return this.permissions.findAll({ order: [['id', 'ASC']] })
  }

  async findPermissions(id: number, user: AuthUser) {
    return (await this.findVisible(id, user)).permissions ?? []
  }

  async assignPermissions({ roleId, permissionIds }: AssignPermissionsDto, user: AuthUser) {
    await this.findOwn(roleId, user)
    const known = await this.permissions.count({ where: { id: permissionIds } })
    if (known !== permissionIds.length) throw new BadRequestException('La lista incluye permisos que no existen')
    this.assertCanGrant(permissionIds, user)

    await this.sequelize.transaction(async transaction => {
      await this.rolePermissions.destroy({ where: { roleId }, transaction })
      await this.rolePermissions.bulkCreate(
        permissionIds.map(permissionId => ({ roleId, permissionId })),
        { transaction }
      )
    })
  }

  async assertAssignable(id: number, user: AuthUser) {
    const role = await this.findVisible(id, user)
    this.assertCanGrant(
      (role.permissions ?? []).map(permission => permission.id),
      user
    )
  }

  /** Sin este control, alguien que gestiona roles podría darse permisos que no tiene. */
  private assertCanGrant(permissionIds: number[], user: AuthUser) {
    const own = new Set(user.permissions.map(permission => permission.id))
    if (!permissionIds.every(id => own.has(id))) {
      throw new ForbiddenException('No podés otorgar permisos que no tenés')
    }
  }

  private async findOwn(id: number, { tenantId }: AuthUser) {
    const role = await this.roles.findOne({ where: { id, userId: tenantId } })
    if (!role) throw new NotFoundException('Rol no encontrado')

    return role
  }

  private async findVisible(id: number, { tenantId }: AuthUser) {
    const role = await this.roles.findOne({
      where: { id, [Op.or]: [{ userId: null, slug: MEMBER_ROLE }, { userId: tenantId }] },
      include: WITH_PERMISSIONS
    })
    if (!role) throw new NotFoundException('Rol no encontrado')

    return role
  }

  private async assertSlugIsFree(slug: string, { tenantId }: AuthUser) {
    if (RESERVED_SLUGS.includes(slug) || (await this.roles.count({ where: { slug, userId: tenantId } }))) {
      throw new ConflictException('Ya existe un rol con ese identificador')
    }
  }
}
