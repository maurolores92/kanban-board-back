import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common'
import { InjectModel } from '@nestjs/sequelize'
import { OWNER_ROLE } from '../access/access.catalog'
import { Role } from '../roles/role.model'
import { Users } from '../users/user.model'
import type { LoginDto, RegisterDto } from './auth.dto'
import { hashPassword, verifyPassword } from './password'
import { SessionService } from './session.service'

@Injectable()
export class AuthService {
  constructor(
    @InjectModel(Users) private readonly users: typeof Users,
    @InjectModel(Role) private readonly roles: typeof Role,
    private readonly sessions: SessionService
  ) {}

  async login({ email, password }: LoginDto) {
    const user = await this.users.scope('withPassword').findOne({ where: { email } })
    // Mismo mensaje en ambos casos: no se revela qué emails están registrados.
    if (!(await verifyPassword(password, user?.password)) || !user) {
      throw new UnauthorizedException('El email o la contraseña no son correctos')
    }
    await user.update({ lastLoginAt: new Date() })

    return this.startSession(user.id)
  }

  /** Quien se registra pasa a ser dueño de un equipo nuevo. */
  async register({ password, ...input }: RegisterDto) {
    if (await this.users.count({ where: { email: input.email } })) {
      throw new ConflictException('Ya existe una cuenta con ese email')
    }
    const role = await this.roles.findOne({ where: { slug: OWNER_ROLE, userId: null }, rejectOnEmpty: true })
    const user = await this.users.create({
      ...input,
      password: await hashPassword(password),
      roleId: role.id,
      isAdmin: true
    })

    return this.startSession(user.id)
  }

  private async startSession(userId: number) {
    const accessToken = await this.sessions.createToken(userId)

    return { accessToken, user: await this.sessions.authenticate(accessToken) }
  }
}
