import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common'
import { InjectModel } from '@nestjs/sequelize'
import type { Transaction } from 'sequelize'
import { Sequelize } from 'sequelize-typescript'
import type { AuthUser } from '../auth/auth-user'
import { ColumnsService } from '../columns/columns.service'
import { NotificationsService } from '../notifications/notifications.service'
import type { Task } from '../tasks/task.model'
import { TasksService } from '../tasks/tasks.service'
import { PERSON_ATTRIBUTES, Users } from '../users/user.model'
import { UsersService } from '../users/users.service'
import { TaskCommentMention } from './comment-mention.model'
import { buildCommentTree, type CommentNode } from './comment-tree'
import { TaskComment } from './comment.model'
import type { SaveCommentDto } from './comments.dto'

const WITH_PEOPLE = [
  { model: Users, as: 'author', attributes: PERSON_ATTRIBUTES },
  {
    model: TaskCommentMention,
    attributes: ['id', 'mentionedUserId'],
    include: [{ model: Users, attributes: PERSON_ATTRIBUTES }]
  }
]

@Injectable()
export class CommentsService {
  constructor(
    @InjectModel(TaskComment) private readonly comments: typeof TaskComment,
    @InjectModel(TaskCommentMention) private readonly mentions: typeof TaskCommentMention,
    private readonly tasks: TasksService,
    private readonly columns: ColumnsService,
    private readonly users: UsersService,
    private readonly notifications: NotificationsService,
    private readonly sequelize: Sequelize
  ) {}

  async findByTask(taskId: number, user: AuthUser) {
    await this.tasks.findOne(taskId, user)
    const comments = await this.comments.findAll({
      where: { taskId },
      include: WITH_PEOPLE,
      order: [
        ['createdAt', 'ASC'],
        ['id', 'ASC']
      ]
    })

    return buildCommentTree(comments.map(comment => comment.toJSON<CommentNode>()))
  }

  async create(taskId: number, input: SaveCommentDto, user: AuthUser, parentCommentId: number | null = null) {
    const task = await this.tasks.findOne(taskId, user)
    const mentioned = await this.getMentioned(input, user)

    const comment = await this.sequelize.transaction(async transaction => {
      const created = await this.comments.create(
        { taskId, parentCommentId, content: input.content, tenantId: user.tenantId, createdBy: user.id },
        { transaction }
      )
      await this.addMentions(created, mentioned, user, transaction)

      return created
    })
    await this.notifyMentions(comment, task, mentioned, user)

    return comment.reload({ include: WITH_PEOPLE })
  }

  async reply(commentId: number, input: SaveCommentDto, user: AuthUser) {
    const parent = await this.findOne(commentId, user)

    return this.create(parent.taskId, input, user, commentId)
  }

  async update(id: number, input: SaveCommentDto, user: AuthUser) {
    const comment = await this.findOwn(id, user)
    if (comment.isDeleted) throw new BadRequestException('No se puede editar un comentario eliminado')

    const task = await this.tasks.findOne(comment.taskId, user)
    const mentioned = await this.getMentioned(input, user)
    const previous = await this.mentions.findAll({ where: { commentId: id } })
    const previousIds = new Set(previous.map(mention => mention.mentionedUserId))
    const added = mentioned.filter(userId => !previousIds.has(userId))
    const removed = previous.filter(mention => !mentioned.includes(mention.mentionedUserId))

    await this.sequelize.transaction(async transaction => {
      await comment.update({ content: input.content }, { transaction })
      await this.mentions.destroy({ where: { id: removed.map(mention => mention.id) }, transaction })
      await this.addMentions(comment, added, user, transaction)
    })
    await this.notifyMentions(comment, task, added, user)

    return comment.reload({ include: WITH_PEOPLE })
  }

  async remove(id: number, user: AuthUser) {
    const comment = await this.findOwn(id, user)
    if (!comment.isDeleted) await comment.update({ isDeleted: true, deletedAt: new Date(), deletedBy: user.id })
  }

  private async findOne(id: number, { tenantId }: AuthUser) {
    const comment = await this.comments.findOne({ where: { id, tenantId } })
    if (!comment) throw new NotFoundException('Comentario no encontrado')

    return comment
  }

  private async findOwn(id: number, user: AuthUser) {
    const comment = await this.findOne(id, user)
    if (comment.createdBy !== user.id) throw new ForbiddenException('Solo podés modificar tus comentarios')

    return comment
  }

  /** Personas mencionadas, sin repetir ni contar a quien escribe. */
  private async getMentioned({ mentionedUserIds = [] }: SaveCommentDto, user: AuthUser) {
    const ids = [...new Set(mentionedUserIds)].filter(id => id !== user.id)
    await this.users.assertInTeam(ids, user)

    return ids
  }

  private addMentions(comment: TaskComment, userIds: number[], user: AuthUser, transaction: Transaction) {
    return this.mentions.bulkCreate(
      userIds.map(mentionedUserId => ({
        commentId: comment.id,
        mentionedUserId,
        mentionedByUserId: user.id,
        tenantId: user.tenantId
      })),
      { transaction }
    )
  }

  private async notifyMentions(comment: TaskComment, task: Task, userIds: number[], user: AuthUser) {
    if (!userIds.length) return
    const { boardId } = await this.columns.findOne(task.boardColumnId, user)

    await Promise.all(
      userIds.map(userId =>
        this.notifications.create({
          userId,
          type: 'mention',
          title: `${user.name} te mencionó en un comentario`,
          message: comment.content,
          tenantId: user.tenantId,
          createdByUserId: user.id,
          data: {
            boardId,
            taskId: task.id,
            taskName: task.name,
            commentId: comment.id,
            commentContent: comment.content
          }
        })
      )
    )
  }
}
