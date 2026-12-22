import type { NestExpressApplication } from '@nestjs/platform-express'
import { Test } from '@nestjs/testing'
import request from 'supertest'
import { AppModule } from '../src/app.module'
import { configureApp } from '../src/configure-app'
import type { PermissionSlug } from '../src/modules/access/access.catalog'

export type Body = Record<string, any>
type Method = 'get' | 'post' | 'put' | 'delete'

export const PASSWORD = 'clave-segura'

let sequence = 0
export const uniqueEmail = () => `persona-${process.pid}-${Date.now()}-${++sequence}@prueba.test`

export const createApp = async () => {
  const module = await Test.createTestingModule({ imports: [AppModule] }).compile()
  const app = module.createNestApplication<NestExpressApplication>({ logger: ['fatal'] })
  configureApp(app)
  await app.listen(0)

  return app
}

/** Cliente de la API. Falla si la respuesta no tiene el estado esperado. */
export const createClient = (app: NestExpressApplication, token?: string) => {
  const send = async (method: Method, path: string, body: Body | undefined, status: number) => {
    const call = request(app.getHttpServer())[method](`/api${path}`)
    if (token) void call.set('Authorization', `Bearer ${token}`)
    const response = await call.send(body)
    if (response.status !== status) {
      throw new Error(`${method} ${path}: ${response.status} en lugar de ${status} — ${response.text}`)
    }

    return response.body as Body
  }

  return {
    get: (path: string, status = 200) => send('get', path, undefined, status),
    post: (path: string, body: Body, status = 201) => send('post', path, body, status),
    put: (path: string, body: Body = {}, status = 200) => send('put', path, body, status),
    remove: (path: string, status = 204) => send('delete', path, undefined, status)
  }
}

export type Session = ReturnType<typeof createClient> & { token: string; user: Body; email: string }

const startSession = async (app: NestExpressApplication, path: string, body: Body, status: number) => {
  const { accessToken, user } = await createClient(app).post(path, body, status)

  return {
    ...createClient(app, accessToken as string),
    token: accessToken as string,
    user,
    email: body.email as string
  }
}

/** Registra a alguien, que queda como dueño de un equipo nuevo. */
export const createOwner = (app: NestExpressApplication): Promise<Session> =>
  startSession(
    app,
    '/auth/register',
    { name: 'Dueña', lastName: 'Prueba', email: uniqueEmail(), phone: '11 5555 5555', password: PASSWORD },
    201
  )

/** Suma a alguien al equipo, con un rol propio si se indican permisos o con el rol global "usuario". */
export const createMember = async (app: NestExpressApplication, owner: Session, permissions?: PermissionSlug[]) => {
  let roleId: number
  if (permissions) {
    const role = await owner.post('/users/roles/create', { name: 'Rol', slug: `rol-${++sequence}` })
    const catalog = (await owner.get('/permissions')) as unknown as { id: number; slug: PermissionSlug }[]
    const permissionIds = catalog.filter(({ slug }) => permissions.includes(slug)).map(({ id }) => id)
    await owner.post('/permissions/assign-to-role', { roleId: role.id as number, permissionIds }, 204)
    roleId = role.id as number
  } else {
    const roles = (await owner.get('/role')) as unknown as { id: number; slug: string }[]
    roleId = roles.find(({ slug }) => slug === 'usuario')!.id
  }
  const email = uniqueEmail()
  await owner.post('/users', { name: 'Miembro', lastName: 'Prueba', email, password: PASSWORD, roleId })

  return startSession(app, '/auth/login', { email, password: PASSWORD }, 200)
}

export type BoardFixture = { id: number; columns: number[]; tasks: number[] }

/** Tablero con las columnas A, B y C, y tres tareas en la primera. */
export const createBoard = async (session: Session): Promise<BoardFixture> => {
  const { id } = await session.post('/boards', { name: 'Tablero' })
  const columns: number[] = []
  for (const name of ['A', 'B', 'C']) columns.push((await session.post(`/boards/${id}/columns`, { name })).id as number)
  const tasks: number[] = []
  for (const name of ['uno', 'dos', 'tres']) {
    tasks.push((await session.post(`/columns/${columns[0]}/tasks`, { name })).id as number)
  }

  return { id: id as number, columns, tasks }
}

/** Orden de las tareas en cada columna. De paso controla que las posiciones sean 0, 1, 2… */
export const getLayout = async (session: Session, boardId: number): Promise<string[][]> => {
  const board = await session.get(`/boards/${boardId}`)

  return (board.columns as { tasks: { name: string; position: number }[] }[]).map(({ tasks }) =>
    tasks.map(({ name, position }, index) => (position === index ? name : `${name}@${position}`))
  )
}
