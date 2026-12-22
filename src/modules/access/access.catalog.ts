type PermissionDefinition = { name: string; type: 'page' | 'action'; resource: string }

const page = (name: string, resource: string): PermissionDefinition => ({ name, type: 'page', resource })
const action = (name: string, resource: string): PermissionDefinition => ({ name, type: 'action', resource })

/** Única fuente de los permisos: de acá salen los tipos, la base de datos y lo que exige cada endpoint. */
export const PERMISSIONS = {
  'view-dashboard': page('Ver panel', '/dashboards'),
  'view-settings': page('Ver configuración', '/settings'),
  'view-roles': page('Ver roles', '/settings/roles'),
  'view-users': page('Ver usuarios', '/settings/users'),
  'view-permissions': page('Ver permisos', '/settings/permissions'),

  'view-boards': action('Ver tableros', 'boards'),
  'create-boards': action('Crear tableros', 'boards'),
  'edit-boards': action('Editar tableros', 'boards'),
  'delete-boards': action('Eliminar tableros', 'boards'),

  'create-columns': action('Crear columnas', 'columns'),
  'edit-columns': action('Editar columnas', 'columns'),
  'delete-columns': action('Eliminar columnas', 'columns'),
  'reorder-columns': action('Ordenar columnas', 'columns'),

  'create-tasks': action('Crear tareas', 'tasks'),
  'edit-tasks': action('Editar tareas', 'tasks'),
  'delete-tasks': action('Eliminar tareas', 'tasks'),
  'move-tasks': action('Mover tareas', 'tasks'),
  'assign-tasks': action('Asignar tareas', 'tasks'),

  'create-users': action('Crear usuarios', 'users'),
  'edit-users': action('Editar usuarios', 'users'),
  'delete-users': action('Eliminar usuarios', 'users'),

  'create-roles': action('Crear roles', 'roles'),
  'edit-roles': action('Editar roles', 'roles'),
  'delete-roles': action('Eliminar roles', 'roles'),
  'assign-permissions': action('Asignar permisos', 'roles')
} satisfies Record<string, PermissionDefinition>

export type PermissionSlug = keyof typeof PERMISSIONS

export const OWNER_ROLE = 'admin'
export const MEMBER_ROLE = 'usuario'

/** Roles compartidos por todos los equipos. Nadie los modifica desde la API. */
export const GLOBAL_ROLES: { slug: string; name: string; color: string; permissions: PermissionSlug[] }[] = [
  { slug: OWNER_ROLE, name: 'Admin', color: '#7367F0', permissions: Object.keys(PERMISSIONS) as PermissionSlug[] },
  {
    slug: MEMBER_ROLE,
    name: 'Usuario',
    color: '#1E9E5A',
    permissions: ['view-dashboard', 'view-boards', 'create-tasks', 'edit-tasks', 'move-tasks', 'assign-tasks']
  }
]
