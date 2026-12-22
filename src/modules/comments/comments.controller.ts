import { Body, Controller, Delete, Get, HttpCode, Post, Put } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { IdParam } from '../../common/id-param'
import type { AuthUser } from '../auth/auth-user'
import { CurrentUser, Requires } from '../auth/auth.decorators'
import { SaveCommentDto } from './comments.dto'
import { CommentsService } from './comments.service'

@ApiTags('Comentarios')
@ApiBearerAuth()
@Requires('view-boards')
@Controller()
export class CommentsController {
  constructor(private readonly comments: CommentsService) {}

  /** Comentarios de la tarea, con sus respuestas anidadas. */
  @Get('tasks/:taskId/comments')
  findByTask(@IdParam('taskId') taskId: number, @CurrentUser() user: AuthUser) {
    return this.comments.findByTask(taskId, user)
  }

  @Post('tasks/:taskId/comments')
  create(@IdParam('taskId') taskId: number, @Body() input: SaveCommentDto, @CurrentUser() user: AuthUser) {
    return this.comments.create(taskId, input, user)
  }

  @Post('comments/:id/replies')
  reply(@IdParam() id: number, @Body() input: SaveCommentDto, @CurrentUser() user: AuthUser) {
    return this.comments.reply(id, input, user)
  }

  @Put('comments/:id')
  update(@IdParam() id: number, @Body() input: SaveCommentDto, @CurrentUser() user: AuthUser) {
    return this.comments.update(id, input, user)
  }

  @HttpCode(204)
  @Delete('comments/:id')
  remove(@IdParam() id: number, @CurrentUser() user: AuthUser) {
    return this.comments.remove(id, user)
  }
}
