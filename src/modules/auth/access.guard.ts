import { ForbiddenException, Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import type { Request } from 'express'
import type { PermissionSlug } from '../access/access.catalog'
import { hasPermission, type AuthUser } from './auth-user'
import { IS_PUBLIC, REQUIRED_PERMISSIONS } from './auth.decorators'
import { SessionService } from './session.service'

/** Guard global: valida la sesión y los permisos de cada endpoint. */
@Injectable()
export class AccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionService
  ) {}

  async canActivate(context: ExecutionContext) {
    const targets = [context.getHandler(), context.getClass()]
    if (this.reflector.getAllAndOverride<boolean | undefined>(IS_PUBLIC, targets)) return true

    const request = context.switchToHttp().getRequest<Request & { user: AuthUser }>()
    const [scheme, token] = request.headers.authorization?.split(' ') ?? []
    request.user = await this.sessions.authenticate(scheme === 'Bearer' ? token : undefined)

    const required = this.reflector.getAllAndOverride<PermissionSlug[] | undefined>(REQUIRED_PERMISSIONS, targets)
    if (required && !required.some(slug => hasPermission(request.user, slug))) {
      throw new ForbiddenException('No tenés permiso para hacer esto')
    }

    return true
  }
}
