import { Injectable, Logger } from '@nestjs/common'
import { WebSocketGateway, WebSocketServer, type OnGatewayConnection } from '@nestjs/websockets'
import type { Namespace, Socket } from 'socket.io'
import type { AuthUser } from '../modules/auth/auth-user'
import { SessionService } from '../modules/auth/session.service'

const userRoom = (id: number) => `user:${id}`
const tenantRoom = (id: number) => `tenant:${id}`

/** Canal en tiempo real. La identidad sale del token, nunca de lo que diga el cliente. */
@Injectable()
@WebSocketGateway({ namespace: '/realtime' })
export class RealtimeGateway implements OnGatewayConnection {
  private readonly logger = new Logger(RealtimeGateway.name)

  @WebSocketServer()
  private readonly server: Namespace

  constructor(private readonly sessions: SessionService) {}

  async handleConnection(client: Socket) {
    try {
      const { token } = client.handshake.auth as { token?: unknown }
      const user = await this.sessions.authenticate(typeof token === 'string' ? token : undefined)
      await client.join([userRoom(user.id), tenantRoom(user.tenantId)])
      client.emit('ready')
    } catch (error) {
      this.logger.debug(`Conexión rechazada: ${error instanceof Error ? error.message : String(error)}`)
      client.disconnect(true)
    }
  }

  notifyUser(userId: number, notification: { id: number; title: string }) {
    this.server.to(userRoom(userId)).emit('new_notification', notification)
  }

  /** Avisa al equipo que un tablero cambió, para que lo vuelva a pedir quien lo esté mirando. */
  boardChanged(boardId: number, { id, tenantId }: AuthUser) {
    this.server.to(tenantRoom(tenantId)).emit('board_changed', { boardId, userId: id })
  }

  disconnectUser(userId: number) {
    this.server.in(userRoom(userId)).disconnectSockets(true)
  }
}
