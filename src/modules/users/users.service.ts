import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common'
import { InjectModel } from '@nestjs/sequelize'
import { Op, type WhereOptions } from 'sequelize'
import { RealtimeGateway } from '../../realtime/realtime.gateway'
import type { AuthUser } from '../auth/auth-user'
import { hashPassword } from '../auth/password'
import { Role } from '../roles/role.model'
import { RolesService } from '../roles/roles.service'
import { Users } from './user.model'
import type { CreateUserDto, UpdateUserDto } from './users.dto'

/** Quien administra el equipo y sus miembros. Un miembro con cuenta propia de administrador es otro equipo. */
const inTeam = (tenantId: number): WhereOptions => ({
  [Op.or]: [{ id: tenantId }, { createdByAdminId: tenantId, isAdmin: false }]
})

@Injectable()
export class UsersService {
  constructor(
    @InjectModel(Users) private readonly users: typeof Users,
    private readonly roles: RolesService,
    private readonly realtime: RealtimeGateway
  ) {}

  findTeam({ tenantId }: AuthUser) {
    return this.users.findAll({ where: inTeam(tenantId), include: [Role], order: [['id', 'ASC']] })
  }

  async assertInTeam(ids: number[], { tenantId }: AuthUser) {
    if (!ids.length) return
    const found = await this.users.count({ where: { [Op.and]: [{ id: ids }, inTeam(tenantId)] } })
    if (found !== ids.length) throw new BadRequestException('La persona elegida no es parte de tu equipo')
  }

  async create({ password, ...input }: CreateUserDto, user: AuthUser) {
    await this.assertEmailIsFree(input.email)
    if (input.roleId) await this.roles.assertAssignable(input.roleId, user)

    const created = await this.users.create({
      ...input,
      password: await hashPassword(password),
      createdByAdminId: user.tenantId
    })

    return this.findOne(created.id, user)
  }

  async update(id: number, input: UpdateUserDto, user: AuthUser) {
    const target = await this.findOne(id, user)
    if (target.isAdmin && target.id !== user.id) {
      throw new BadRequestException('Solo quien administra el equipo puede modificar su cuenta')
    }
    if (input.email && input.email !== target.email) await this.assertEmailIsFree(input.email)
    if (input.roleId !== undefined && input.roleId !== target.roleId) {
      if (target.isAdmin) throw new BadRequestException('No se puede cambiar el rol de quien administra el equipo')
      if (input.roleId) await this.roles.assertAssignable(input.roleId, user)
    }
    await target.update(input)

    return this.findOne(id, user)
  }

  async remove(id: number, user: AuthUser) {
    const target = await this.findOne(id, user)
    if (target.id === user.id) throw new BadRequestException('No podés eliminar tu propio usuario')
    if (target.isAdmin) throw new BadRequestException('No se puede eliminar a quien administra el equipo')

    await target.destroy()
    this.realtime.disconnectUser(id)
  }

  private async findOne(id: number, { tenantId }: AuthUser) {
    const user = await this.users.findOne({ where: { [Op.and]: [{ id }, inTeam(tenantId)] }, include: [Role] })
    if (!user) throw new NotFoundException('Usuario no encontrado')

    return user
  }

  private async assertEmailIsFree(email: string) {
    if (await this.users.count({ where: { email } })) throw new ConflictException('Ya existe una cuenta con ese email')
  }
}
