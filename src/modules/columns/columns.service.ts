import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { InjectModel } from '@nestjs/sequelize'
import { Sequelize } from 'sequelize-typescript'
import { AiService } from '../../ai/ai.service'
import { COLUMNS_PROMPT } from '../../ai/prompts'
import { savePositions } from '../../database/positions'
import { RealtimeGateway } from '../../realtime/realtime.gateway'
import type { AuthUser } from '../auth/auth-user'
import { BoardsService, suggestedName } from '../boards/boards.service'
import { BoardColumn } from './column.model'
import type { ColumnPositionDto, SaveColumnDto } from './columns.dto'

@Injectable()
export class ColumnsService {
  constructor(
    @InjectModel(BoardColumn) private readonly columns: typeof BoardColumn,
    private readonly boards: BoardsService,
    private readonly sequelize: Sequelize,
    private readonly realtime: RealtimeGateway,
    private readonly ai: AiService
  ) {}

  async findOne(id: number, { tenantId }: AuthUser) {
    const column = await this.columns.findOne({ where: { id, tenantId } })
    if (!column) throw new NotFoundException('Columna no encontrada')

    return column
  }

  async create(boardId: number, { name, position }: SaveColumnDto, user: AuthUser) {
    await this.boards.findOne(boardId, user)
    const last = await this.columns.max<number | null, BoardColumn>('position', { where: { boardId } })
    const column = await this.columns.create({
      name,
      boardId,
      position: position ?? (last ?? -1) + 1,
      tenantId: user.tenantId,
      createdBy: user.id
    })
    this.realtime.boardChanged(boardId, user)

    return column
  }

  async update(id: number, { name }: SaveColumnDto, user: AuthUser) {
    const column = await this.findOne(id, user)
    await column.update({ name })
    this.realtime.boardChanged(column.boardId, user)

    return column
  }

  async remove(id: number, user: AuthUser) {
    const column = await this.findOne(id, user)
    await column.destroy()
    this.realtime.boardChanged(column.boardId, user)
  }

  async reorder(items: ColumnPositionDto[], user: AuthUser) {
    const ids = [...items].sort((a, b) => a.position - b.position).map(({ id }) => id)

    const boardId = await this.sequelize.transaction(async transaction => {
      const columns = await this.columns.findAll({ where: { id: ids, tenantId: user.tenantId }, transaction })
      const boardIds = new Set(columns.map(column => column.boardId))
      if (columns.length !== ids.length || boardIds.size !== 1) {
        throw new BadRequestException('Las columnas tienen que existir y ser del mismo tablero')
      }
      await savePositions(this.sequelize, 'board_columns', ids, transaction)

      return columns[0].boardId
    })
    this.realtime.boardChanged(boardId, user)
  }

  async suggest(boardId: number, prompt: string, user: AuthUser) {
    await this.boards.findOne(boardId, user)

    return { columns: await this.ai.suggest(COLUMNS_PROMPT, prompt, suggestedName, 6) }
  }
}
