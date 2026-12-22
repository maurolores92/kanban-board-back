import type { NestExpressApplication } from '@nestjs/platform-express'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { Role } from '../src/modules/roles/role.model'
import {
  createApp,
  createBoard,
  createClient,
  createMember,
  createOwner,
  PASSWORD,
  uniqueEmail,
  type Session
} from './helpers'

let app: NestExpressApplication
let owner: Session
beforeAll(async () => void (app = await createApp()))
afterAll(() => app.close())
beforeEach(async () => void (owner = await createOwner(app)))

const newUser = (extra = {}) => ({ name: 'Ana', lastName: 'Paz', email: uniqueEmail(), password: PASSWORD, ...extra })

describe('aislamiento entre equipos', () => {
  it('no deja ver ni tocar nada de otro equipo', async () => {
    const board = await createBoard(owner)
    const [task] = board.tasks
    const comment = await owner.post(`/tasks/${task}/comments`, { content: 'Privado' })
    const member = await createMember(app, owner)
    const role = await owner.post('/users/roles/create', { name: 'Propio', slug: 'propio' })
    const stranger = await createOwner(app)

    await stranger.get(`/boards/${board.id}`, 404)
    await stranger.put(`/boards/${board.id}`, { name: 'X' }, 404)
    await stranger.remove(`/boards/${board.id}`, 404)
    await stranger.put('/boards/reorder', { boardIds: [board.id] }, 400)
    await stranger.post(`/boards/${board.id}/columns`, { name: 'X' }, 404)
    await stranger.put('/columns/reorder', { items: [{ id: board.columns[0], position: 1 }] }, 400)
    await stranger.remove(`/columns/${board.columns[0]}`, 404)
    await stranger.post(`/columns/${board.columns[0]}/tasks`, { name: 'X' }, 404)
    await stranger.get(`/tasks/${task}`, 404)
    await stranger.put(`/tasks/${task}`, { name: 'X' }, 404)
    await stranger.put(`/tasks/${task}/move`, { boardColumnId: board.columns[1], position: 0 }, 404)
    await stranger.get(`/tasks/${task}/comments`, 404)
    await stranger.post(`/comments/${comment.id}/replies`, { content: 'X' }, 404)
    await stranger.put(`/users/${member.user.id}`, { name: 'X' }, 404)
    await stranger.remove(`/users/${member.user.id}`, 404)
    await stranger.get(`/permissions/role/${role.id}`, 404)
    await stranger.post('/permissions/assign-to-role', { roleId: role.id as number, permissionIds: [] }, 404)
    await stranger.post('/users', newUser({ roleId: role.id as number }), 404)

    const own = await createBoard(stranger)
    await stranger.put(`/tasks/${own.tasks[0]}`, { assignedUserId: member.user.id as number }, 400)
    await stranger.put(`/tasks/${own.tasks[0]}/move`, { boardColumnId: board.columns[0], position: 0 }, 404)
    expect(await stranger.get('/users/all')).toHaveLength(1)
  })

  it('no acepta cambiar un tablero de equipo desde el cuerpo del pedido', async () => {
    const { id } = await createBoard(owner)

    await owner.put(`/boards/${id}`, { name: 'X', tenantId: 1 }, 400)
  })

  it('comparte los tableros con los miembros del equipo', async () => {
    const { id } = await createBoard(owner)
    const member = await createMember(app, owner)

    expect(await member.get(`/boards/${id}`)).toMatchObject({ id })
    expect(await member.get('/users/all')).toHaveLength(2)
  })
})

describe('permisos', () => {
  it('exige en la API el permiso de cada acción', async () => {
    const board = await createBoard(owner)
    const reader = await createMember(app, owner, ['view-boards'])

    await reader.get(`/boards/${board.id}`)
    await reader.post('/boards', { name: 'X' }, 403)
    await reader.put(`/boards/${board.id}`, { name: 'X' }, 403)
    await reader.remove(`/columns/${board.columns[0]}`, 403)
    await reader.put(`/tasks/${board.tasks[0]}`, { name: 'X' }, 403)
    await reader.put(`/tasks/${board.tasks[0]}/move`, { boardColumnId: board.columns[1], position: 0 }, 403)
    await reader.post('/users', newUser(), 403)
    await reader.get('/permissions', 403)
  })

  it('separa editar una tarea de asignarla', async () => {
    const { tasks } = await createBoard(owner)
    const editor = await createMember(app, owner, ['view-boards', 'edit-tasks'])

    // Guardar el formulario sin cambiar a la persona asignada está permitido.
    await editor.put(`/tasks/${tasks[0]}`, { name: 'Nuevo título', assignedUserId: null })
    await editor.put(`/tasks/${tasks[0]}`, { assignedUserId: editor.user.id as number }, 403)
  })

  it('aplica en el momento los permisos que se quitan', async () => {
    const member = await createMember(app, owner, ['view-boards'])
    await member.get('/boards')
    const [role] = (await owner.get('/users/roles/my-roles')) as unknown as { id: number }[]
    await owner.post('/permissions/assign-to-role', { roleId: role.id, permissionIds: [] }, 204)

    await member.get('/boards', 403)
  })

  it('no deja que alguien se dé permisos que no tiene', async () => {
    const manager = await createMember(app, owner, [
      'view-permissions',
      'view-users',
      'assign-permissions',
      'create-roles',
      'edit-users'
    ])
    const catalog = (await manager.get('/permissions')) as unknown as { id: number }[]
    const role = await manager.post('/users/roles/create', { name: 'Total', slug: 'total' })
    const everything = { roleId: role.id as number, permissionIds: catalog.map(({ id }) => id) }
    await manager.post('/permissions/assign-to-role', everything, 403)

    await owner.post('/permissions/assign-to-role', everything, 204)
    await manager.put(`/users/${manager.user.id}`, { roleId: role.id as number }, 403)
  })
})

describe('usuarios y roles', () => {
  it('no permite asignar los roles de administración', async () => {
    const [superadmin] = await Role.findOrCreate({
      where: { slug: 'superadmin', userId: null },
      defaults: { name: 'S' }
    })
    const admin = await Role.findOne({ where: { slug: 'admin', userId: null }, rejectOnEmpty: true })

    await owner.post('/users', newUser({ roleId: superadmin.id }), 404)
    await owner.post('/users', newUser({ roleId: admin.id }), 404)
    await owner.post('/users/roles/create', { name: 'Trampa', slug: 'superadmin' }, 409)
  })

  it('no permite modificar un rol global, que comparten todos los equipos', async () => {
    const role = await Role.findOne({ where: { slug: 'usuario', userId: null }, rejectOnEmpty: true })

    await owner.put(`/users/roles/${role.id}`, { name: 'X' }, 404)
    await owner.post('/permissions/assign-to-role', { roleId: role.id, permissionIds: [] }, 404)
  })

  it('elimina a quien creó y tenía asignadas tareas, y las conserva sin asignar', async () => {
    const board = await createBoard(owner)
    const member = await createMember(app, owner)
    const task = await member.post(`/columns/${board.columns[1]}/tasks`, {
      name: 'De quien se va',
      assignedUserId: member.user.id as number
    })
    await member.post(`/tasks/${task.id}/comments`, { content: 'Chau' })

    await owner.remove(`/users/${member.user.id}`)

    await member.get('/auth/me', 401)
    expect(await owner.get(`/tasks/${task.id}`)).toMatchObject({ assignedUserId: null, assignedUser: null })
    expect(await owner.get(`/tasks/${task.id}/comments`)).toMatchObject([{ content: 'Chau', author: null }])
  })

  it('protege la cuenta que administra el equipo', async () => {
    const manager = await createMember(app, owner, ['view-users', 'edit-users', 'delete-users'])

    await manager.remove(`/users/${owner.user.id}`, 400)
    await manager.put(`/users/${owner.user.id}`, { email: uniqueEmail() }, 400)
    await owner.remove(`/users/${owner.user.id}`, 400)
  })

  it('deja sin permisos a quien tenía un rol eliminado', async () => {
    const member = await createMember(app, owner, ['view-boards'])
    const [role] = (await owner.get('/users/roles/my-roles')) as unknown as { id: number }[]
    await owner.remove(`/users/roles/${role.id}`)

    expect(await member.get('/auth/me')).toMatchObject({ role: null, permissions: [] })
  })

  it('rechaza identificadores inválidos sin llegar a la base', async () => {
    for (const id of ['abc', '0', '-1', '1.5', '99999999999']) await owner.get(`/boards/${id}`, 400)
    await createClient(app, owner.token).get('/no-existe', 404)
  })
})
