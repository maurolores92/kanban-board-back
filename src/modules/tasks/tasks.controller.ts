import { Body, Controller, Delete, Get, HttpCode, Post, Put } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { SuggestDto } from '../../ai/suggest.dto'
import { ThrottleAi } from '../../ai/throttle-ai'
import { IdParam } from '../../common/id-param'
import type { AuthUser } from '../auth/auth-user'
import { CurrentUser, Requires } from '../auth/auth.decorators'
import { CreateTaskDto, MoveTaskDto, UpdateTaskDto } from './tasks.dto'
import { TasksService } from './tasks.service'

@ApiTags('Tareas')
@ApiBearerAuth()
@Controller()
export class TasksController {
  constructor(private readonly tasks: TasksService) {}

  @Requires('create-tasks')
  @Post('columns/:columnId/tasks')
  create(@IdParam('columnId') columnId: number, @Body() input: CreateTaskDto, @CurrentUser() user: AuthUser) {
    return this.tasks.create(columnId, input, user)
  }

  /** Extrae tareas de un texto con IA. No guarda nada. */
  @Requires('create-tasks')
  @ThrottleAi()
  @HttpCode(200)
  @Post('columns/:columnId/tasks/generate-with-ai')
  suggest(@IdParam('columnId') columnId: number, @Body() { prompt }: SuggestDto, @CurrentUser() user: AuthUser) {
    return this.tasks.suggest(columnId, prompt, user)
  }

  @Requires('view-boards')
  @Get('tasks/:id')
  findOne(@IdParam() id: number, @CurrentUser() user: AuthUser) {
    return this.tasks.findOne(id, user)
  }

  @Requires('edit-tasks')
  @Put('tasks/:id')
  update(@IdParam() id: number, @Body() input: UpdateTaskDto, @CurrentUser() user: AuthUser) {
    return this.tasks.update(id, input, user)
  }

  /** Cambia la tarea de columna o de lugar y reacomoda al resto. */
  @Requires('move-tasks')
  @Put('tasks/:id/move')
  move(@IdParam() id: number, @Body() input: MoveTaskDto, @CurrentUser() user: AuthUser) {
    return this.tasks.move(id, input, user)
  }

  @Requires('delete-tasks')
  @HttpCode(204)
  @Delete('tasks/:id')
  remove(@IdParam() id: number, @CurrentUser() user: AuthUser) {
    return this.tasks.remove(id, user)
  }
}
