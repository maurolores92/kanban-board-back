import type { Transaction } from 'sequelize'
import type { Sequelize } from 'sequelize-typescript'
import { GLOBAL_ROLES, PERMISSIONS } from './access.catalog'

/** Lleva el catálogo de permisos y los roles globales a la base. Se puede ejecutar las veces que haga falta. */
export const syncAccess = async (sequelize: Sequelize, transaction: Transaction) => {
  for (const [slug, { name, type, resource }] of Object.entries(PERMISSIONS)) {
    await sequelize.query(
      `INSERT INTO permissions (slug, name, type, resource, description, created_at, updated_at)
       VALUES (:slug, :name, :type, :resource, :description, now(), now())
       ON CONFLICT (slug) DO UPDATE SET name = excluded.name, type = excluded.type, resource = excluded.resource`,
      {
        replacements: {
          slug,
          name,
          type,
          resource,
          description: `Permite ${name.charAt(0).toLowerCase()}${name.slice(1)}`
        },
        transaction
      }
    )
  }

  for (const { permissions, ...role } of GLOBAL_ROLES) {
    await sequelize.query(
      `INSERT INTO roles (slug, name, color, created_at, updated_at)
       SELECT :slug, :name, :color, now(), now()
       WHERE NOT EXISTS (SELECT 1 FROM roles WHERE slug = :slug AND user_id IS NULL)`,
      { replacements: role, transaction }
    )
    await sequelize.query(
      `INSERT INTO role_permissions (role_id, permission_id)
       SELECT roles.id, permissions.id FROM roles, permissions
       WHERE roles.slug = :slug AND roles.user_id IS NULL AND permissions.slug IN (:permissions)
       ON CONFLICT DO NOTHING`,
      { replacements: { slug: role.slug, permissions }, transaction }
    )
  }
}
