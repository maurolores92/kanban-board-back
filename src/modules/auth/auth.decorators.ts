import { applyDecorators, createParamDecorator, SetMetadata, type ExecutionContext } from '@nestjs/common'
import { ApiForbiddenResponse } from '@nestjs/swagger'
import type { PermissionSlug } from '../access/access.catalog'
import type { AuthUser } from './auth-user'

export const IS_PUBLIC = 'isPublic'
export const REQUIRED_PERMISSIONS = 'requiredPermissions'

/** Todos los endpoints piden sesión; este decorador marca las excepciones. */
export const Public = () => SetMetadata(IS_PUBLIC, true)

/** Exige al menos uno de los permisos indicados. */
export const Requires = (...permissions: PermissionSlug[]) =>
  applyDecorators(
    SetMetadata(REQUIRED_PERMISSIONS, permissions),
    ApiForbiddenResponse({ description: `Requiere el permiso ${permissions.join(' o ')}` })
  )

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext) => context.switchToHttp().getRequest<{ user: AuthUser }>().user
)
