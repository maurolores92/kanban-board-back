import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { InjectModel } from '@nestjs/sequelize'
import { Sequelize } from 'sequelize-typescript'
import { z } from 'zod'
import { AiService } from '../../ai/ai.service'
import { BOARDS_PROMPT } from '../../ai/prompts'
import { savePositions } from '../../database/positions'
import { RealtimeGateway } from '../../realtime/realtime.gateway'
import type { AuthUser } from '../auth/auth-user'
import { BoardColumn } from '../columns/column.model'
import { Task } from '../tasks/task.model'
import { PERSON_ATTRIBUTES, Users } from '../users/user.model'
import { Board } from './board.model'
import type { SaveBoardDto } from './boards.dto'

export const suggestedName = z.string().trim().min(1).max(100)

@Injectable()
export class BoardsService {
  constructor(
    @InjectModel(Board) private readonly boards: typeof Board,
    private readonly sequelize: Sequelize,
    private readonly realtime: RealtimeGateway,
    private readonly ai: AiService
  ) {}

  findAll({ tenantId }: AuthUser) {
    return this.boards.findAll({
      where: { tenantId },
      order: [
        ['position', 'ASC'],
        ['id', 'ASC']
      ]
    })
  }

  /** Un tablero de otro equipo se informa como inexistente. */
  async findOne(id: number, { tenantId }: AuthUser) {
    const board = await this.boards.findOne({ where: { id, tenantId } })
    if (!board) throw new NotFoundException('Tablero no encontrado')

    return board
  }

  /** Tablero con sus columnas y tareas, en una sola consulta. */
  async findDetail(id: number, { tenantId }: AuthUser) {
    const columns = { model: BoardColumn, as: 'columns' }
    const tasks = { model: Task, as: 'tasks' }
    const board = await this.boards.findOne({
      where: { id, tenantId },
      include: [{ ...columns, include: [{ ...tasks, include: [{ model: Users, attributes: PERSON_ATTRIBUTES }] }] }],
      order: [
        [columns, 'position', 'ASC'],
        [columns, 'id', 'ASC'],
        [columns, tasks, 'position', 'ASC'],
        [columns, tasks, 'id', 'ASC']
      ]
    })
    if (!board) throw new NotFoundException('Tablero no encontrado')

    return board
  }

  async create({ name, position }: SaveBoardDto, { id, tenantId }: AuthUser) {
    const last = await this.boards.max<number | null, Board>('position', { where: { tenantId } })

    return this.boards.create({ name, position: position ?? (last ?? -1) + 1, tenantId, createdBy: id })
  }

  async update(id: number, { name }: SaveBoardDto, user: AuthUser) {
    const board = await this.findOne(id, user)
    await board.update({ name })
    this.realtime.boardChanged(id, user)

    return board
  }

  async remove(id: number, user: AuthUser) {
    // Las columnas, tareas y comentarios se borran en cascada.
    await (await this.findOne(id, user)).destroy()
    this.realtime.boardChanged(id, user)
  }

  async reorder(boardIds: number[], { tenantId }: AuthUser) {
    await this.sequelize.transaction(async transaction => {
      const found = await this.boards.count({ where: { id: boardIds, tenantId }, transaction })
      if (found !== boardIds.length) throw new BadRequestException('La lista incluye tableros que no existen')
      await savePositions(this.sequelize, 'boards', boardIds, transaction)
    })
  }

  async suggest(prompt: string) {
    return { boards: await this.ai.suggest(BOARDS_PROMPT, prompt, suggestedName, 5) }
  }
}
