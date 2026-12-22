import type { NestExpressApplication } from '@nestjs/platform-express'
import type { AddressInfo } from 'node:net'
import { io, type Socket } from 'socket.io-client'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import {
  createApp,
  createBoard,
  createMember,
  createOwner,
  type BoardFixture,
  type Body,
  type Session
} from './helpers'

let app: NestExpressApplication
let owner: Session
let member: Session
let board: BoardFixture
beforeAll(async () => void (app = await createApp()))
afterAll(() => app.close())
beforeEach(async () => {
  owner = await createOwner(app)
  member = await createMember(app, owner)
  board = await createBoard(owner)
})

const getNotifications = async (session: Session, status = 'all') =>
  (await session.get(`/notifications/me?status=${status}`)) as unknown as Body[]

describe('comentarios y menciones', () => {
  it('anida las respuestas y oculta el contenido eliminado', async () => {
    const path = `/tasks/${board.tasks[0]}/comments`
    const comment = await owner.post(path, { content: 'Dato que se borra' })
    await member.post(`/comments/${comment.id}/replies`, { content: 'Respuesta' })
    await member.remove(`/comments/${comment.id}`, 403)
    await owner.remove(`/comments/${comment.id}`)

    expect(await owner.get(path)).toMatchObject([
      { content: 'Comentario eliminado', isDeleted: true, replies: [{ content: 'Respuesta', replies: [] }] }
    ])
  })

  it('notifica solo a las menciones nuevas al editar', async () => {
    const memberId = member.user.id as number
    const mention = { content: 'Hola', mentionedUserIds: [memberId, memberId, owner.user.id as number] }
    const comment = await owner.post(`/tasks/${board.tasks[0]}/comments`, mention)
    await owner.put(`/comments/${comment.id}`, { content: 'Hola de nuevo', mentionedUserIds: [memberId] })

    expect(await getNotifications(member)).toMatchObject([
      { type: 'mention', data: { boardId: board.id, taskId: board.tasks[0], commentContent: 'Hola' } }
    ])
    expect(await getNotifications(owner)).toEqual([])
  })

  it('no menciona a personas de otro equipo', async () => {
    const stranger = await createOwner(app)
    const body = { content: 'Hola', mentionedUserIds: [stranger.user.id as number] }

    await owner.post(`/tasks/${board.tasks[0]}/comments`, body, 400)
  })
})

describe('notificaciones', () => {
  it('avisa al asignar y al desasignar, pero no a quien lo hace', async () => {
    const path = `/tasks/${board.tasks[0]}`
    await owner.put(path, { assignedUserId: member.user.id as number })
    await owner.put(path, { assignedUserId: owner.user.id as number })

    expect((await getNotifications(member)).map(({ type }) => type as string).sort()).toEqual([
      'task_assigned',
      'task_unassigned'
    ])
    expect(await getNotifications(owner)).toEqual([])
  })

  it('marca como leídas solo las propias', async () => {
    await owner.put(`/tasks/${board.tasks[0]}`, { assignedUserId: member.user.id as number })
    const [{ id }] = await getNotifications(member, 'unread')

    await owner.put(`/notifications/${id}/read`, {}, 404)
    expect(await member.put('/notifications/me/read-all')).toEqual({ updated: 1 })
    expect(await getNotifications(member, 'unread')).toEqual([])
  })
})

describe('tiempo real', () => {
  const sockets: Socket[] = []
  afterEach(() => sockets.splice(0).forEach(socket => socket.disconnect()))

  const connect = (token?: string) => {
    const { port } = app.getHttpServer().address() as AddressInfo
    const socket = io(`http://localhost:${port}/realtime`, {
      transports: ['websocket'],
      reconnection: false,
      forceNew: true,
      auth: { token }
    })
    sockets.push(socket)

    return socket
  }
  const waitFor = <T = unknown>(socket: Socket, event: string) =>
    new Promise<T>(resolve => socket.once(event, value => resolve(value as T)))

  it('rechaza conexiones sin un token válido', async () => {
    for (const token of [undefined, 'inventado']) {
      expect(await waitFor(connect(token), 'disconnect')).toBe('io server disconnect')
    }
  })

  it('entrega cada notificación a su destinatario y los cambios del tablero a su equipo', async () => {
    const stranger = await createOwner(app)
    const [memberSocket, strangerSocket] = [connect(member.token), connect(stranger.token)]
    const leaked: string[] = []
    strangerSocket.onAny((event: string) => void (event !== 'ready' && leaked.push(event)))
    // Un cliente viejo o malicioso que se presenta como otra persona no cambia nada.
    strangerSocket.on('connect', () => strangerSocket.emit('register_user', { userId: member.user.id as number }))
    await Promise.all([waitFor(memberSocket, 'ready'), waitFor(strangerSocket, 'ready')])

    const notification = waitFor<Body>(memberSocket, 'new_notification')
    const change = waitFor<Body>(memberSocket, 'board_changed')
    await owner.put(`/tasks/${board.tasks[0]}`, { assignedUserId: member.user.id as number })

    expect(await notification).toMatchObject({ title: 'Tarea asignada' })
    expect(await change).toEqual({ boardId: board.id, userId: owner.user.id })
    expect(leaked).toEqual([])
  })

  it('desconecta a quien se elimina del equipo', async () => {
    const socket = connect(member.token)
    await waitFor(socket, 'ready')
    const disconnected = waitFor(socket, 'disconnect')
    await owner.remove(`/users/${member.user.id}`)

    expect(await disconnected).toBe('io server disconnect')
  })
})
