import { Injectable, UnauthorizedException } from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import { InjectModel } from '@nestjs/sequelize'
import { Permission } from '../access/permission.model'
import { Role } from '../roles/role.model'
import { Users } from '../users/user.model'
import type { AuthUser } from './auth-user'

type TokenPayload = { sub: number; iat: number }

@Injectable()
export class SessionService {
  constructor(
    @InjectModel(Users) private readonly users: typeof Users,
    private readonly jwt: JwtService
  ) {}

  createToken(userId: number) {
    return this.jwt.signAsync({ sub: userId })
  }

  /**
   * Lee a la persona de la base en cada pedido. Así, quitarle un permiso, eliminarla
   * o cambiarle la contraseña tiene efecto en el momento y no cuando vence el token.
   */
  async authenticate(token: string | undefined): Promise<AuthUser> {
    const payload = await this.verify(token)
    const user = await this.users.findByPk(payload.sub, {
      attributes: { include: ['passwordChangedAt'], exclude: ['password'] },
      include: [{ model: Role, include: [{ model: Permission, through: { attributes: [] } }] }]
    })
    if (!user || this.isOlderThanPassword(payload, user)) throw new UnauthorizedException('La sesión no es válida')

    return {
      id: user.id,
      name: user.name,
      lastName: user.lastName,
      email: user.email,
      phone: user.phone,
      role: user.role?.slug ?? null,
      isAdmin: user.isAdmin,
      tenantId: (!user.isAdmin && user.createdByAdminId) || user.id,
      permissions: user.role?.permissions ?? []
    }
  }

  private async verify(token: string | undefined) {
    try {
      const payload = await this.jwt.verifyAsync<Partial<TokenPayload>>(token ?? '')
      if (typeof payload.sub === 'number') return payload as TokenPayload
    } catch {
      // Vencido, mal firmado o ausente: para quien llama es lo mismo.
    }
    throw new UnauthorizedException('Tenés que iniciar sesión')
  }

  private isOlderThanPassword({ iat }: TokenPayload, { passwordChangedAt }: Users) {
    // `iat` viene en segundos enteros.
    return passwordChangedAt !== null && iat < Math.floor(passwordChangedAt.getTime() / 1000)
  }
}
