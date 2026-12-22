import type { PermissionSlug } from '../access/access.catalog'
import type { Permission } from '../access/permission.model'

/** Persona autenticada, tal como queda disponible en cada pedido. */
export type AuthUser = {
  id: number
  name: string
  lastName: string
  email: string
  phone: string | null
  role: string | null
  isAdmin: boolean
  /** Equipo cuyos datos puede ver. Coincide con el id de quien lo administra. */
  tenantId: number
  permissions: Permission[]
}

export const hasPermission = (user: AuthUser, slug: PermissionSlug) =>
  user.permissions.some(permission => permission.slug === slug)
