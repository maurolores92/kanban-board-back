import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common'
import { InjectModel } from '@nestjs/sequelize'
import type { Transaction } from 'sequelize'
import { Sequelize } from 'sequelize-typescript'
import { z } from 'zod'
import { AiService } from '../../ai/ai.service'
import { TASKS_PROMPT } from '../../ai/prompts'
import { savePositions } from '../../database/positions'
import { RealtimeGateway } from '../../realtime/realtime.gateway'
import { hasPermission, type AuthUser } from '../auth/auth-user'
import { BoardColumn } from '../columns/column.model'
import { ColumnsService } from '../columns/columns.service'
import type { NotificationType } from '../notifications/notification.model'
import { NotificationsService } from '../notifications/notifications.service'
import { PERSON_ATTRIBUTES, Users } from '../users/user.model'
import { UsersService } from '../users/users.service'
import { Task } from './task.model'
import type { CreateTaskDto, MoveTaskDto, UpdateTaskDto } from './tasks.dto'

const WITH_ASSIGNEE = [{ model: Users, attributes: PERSON_ATTRIBUTES }]

const suggestedTask = z.object({
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().max(500).catch('')
})

@Injectable()
export class TasksService {
  constructor(
    @InjectModel(Task) private readonly tasks: typeof Task,
    @InjectModel(BoardColumn) private readonly boardColumns: typeof BoardColumn,
    private readonly columns: ColumnsService,
    private readonly users: UsersService,
    private readonly notifications: NotificationsService,
    private readonly sequelize: Sequelize,
    private readonly realtime: RealtimeGateway,
    private readonly ai: AiService
  ) {}

  async findOne(id: number, { tenantId }: AuthUser) {
    const task = await this.tasks.findOne({ where: { id, tenantId }, include: WITH_ASSIGNEE })
    if (!task) throw new NotFoundException('Tarea no encontrada')

    return task
  }

  async create(boardColumnId: number, { position, ...input }: CreateTaskDto, user: AuthUser) {
    const { boardId } = await this.columns.findOne(boardColumnId, user)
    await this.checkAssignee(input.assignedUserId, null, user)

    const last = await this.tasks.max<number | null, Task>('position', { where: { boardColumnId } })
    const task = await this.tasks.create({
      ...input,
      boardColumnId,
      position: position ?? (last ?? -1) + 1,
      tenantId: user.tenantId,
      createdBy: user.id
    })
    await this.notifyAssignment(task, null, boardId, user)
    this.realtime.boardChanged(boardId, user)

    return task.reload({ include: WITH_ASSIGNEE })
  }

  async update(id: number, input: UpdateTaskDto, user: AuthUser) {
    const task = await this.findOne(id, user)
    const previousAssignee = task.assignedUserId
    await this.checkAssignee(input.assignedUserId, previousAssignee, user)

    await task.update(input)
    const { boardId } = await this.columns.findOne(task.boardColumnId, user)
    await this.notifyAssignment(task, previousAssignee, boardId, user)
    this.realtime.boardChanged(boardId, user)

    return task.reload({ include: WITH_ASSIGNEE })
  }

  async remove(id: number, user: AuthUser) {
    const task = await this.findOne(id, user)
    const { boardId } = await this.columns.findOne(task.boardColumnId, user)
    await task.destroy()
    this.realtime.boardChanged(boardId, user)
  }

  /** Mueve la tarea y renumera las columnas afectadas, para que nunca queden posiciones repetidas. */
  async move(id: number, { boardColumnId, position }: MoveTaskDto, user: AuthUser) {
    // Fuera de la transacción: pedir una segunda conexión desde adentro puede agotar el pool y trabar a todos.
    const { boardId } = await this.columns.findOne(boardColumnId, user)

    await this.sequelize.transaction(async transaction => {
      const columnIds = await this.lockColumns(boardId, transaction)
      const task = await this.tasks.findOne({ where: { id, tenantId: user.tenantId }, transaction })
      if (!task) throw new NotFoundException('Tarea no encontrada')

      const sourceColumnId = task.boardColumnId
      if (!columnIds.includes(sourceColumnId)) {
        throw new BadRequestException('Solo se puede mover dentro del mismo tablero')
      }

      const ids = (await this.getSortedIds(boardColumnId, transaction)).filter(taskId => taskId !== id)
      ids.splice(position, 0, id)
      await task.update({ boardColumnId }, { transaction })
      await savePositions(this.sequelize, 'tasks', ids, transaction)

      if (sourceColumnId !== boardColumnId) {
        const remaining = await this.getSortedIds(sourceColumnId, transaction)
        await savePositions(this.sequelize, 'tasks', remaining, transaction)
      }
    })
    this.realtime.boardChanged(boardId, user)

    return this.findOne(id, user)
  }

  async suggest(boardColumnId: number, prompt: string, user: AuthUser) {
    await this.columns.findOne(boardColumnId, user)

    return { tasks: await this.ai.suggest(TASKS_PROMPT, prompt, suggestedTask, 10) }
  }

  /** Bloquea las columnas del tablero: dos personas que mueven tareas a la vez lo hacen de a una. */
  private async lockColumns(boardId: number, transaction: Transaction) {
    const columns = await this.boardColumns.findAll({
      where: { boardId },
      order: [['id', 'ASC']],
      lock: transaction.LOCK.UPDATE,
      transaction
    })

    return columns.map(column => column.id)
  }

  private async getSortedIds(boardColumnId: number, transaction: Transaction) {
    const tasks = await this.tasks.findAll({
      attributes: ['id'],
      where: { boardColumnId },
      order: [
        ['position', 'ASC'],
        ['id', 'ASC']
      ],
      transaction
    })

    return tasks.map(task => task.id)
  }

  private async checkAssignee(next: number | null | undefined, previous: number | null, user: AuthUser) {
    if (next === undefined || next === previous) return
    if (!hasPermission(user, 'assign-tasks')) throw new ForbiddenException('No tenés permiso para asignar tareas')
    if (next !== null) await this.users.assertInTeam([next], user)
  }

  private async notifyAssignment(task: Task, previous: number | null, boardId: number, user: AuthUser) {
    const next = task.assignedUserId ?? null
    if (next === previous) return

    const notify = (userId: number | null, type: NotificationType, title: string, message: string) =>
      userId && userId !== user.id
        ? this.notifications.create({
            userId,
            type,
            title,
            message,
            tenantId: user.tenantId,
            createdByUserId: user.id,
            data: { taskId: task.id, taskName: task.name, boardId, boardColumnId: task.boardColumnId }
          })
        : undefined

    await Promise.all([
      notify(next, 'task_assigned', 'Tarea asignada', `Te asignaron la tarea "${task.name}"`),
      notify(previous, 'task_unassigned', 'Tarea desasignada', `Ya no tenés asignada la tarea "${task.name}"`)
    ])
  }
}
