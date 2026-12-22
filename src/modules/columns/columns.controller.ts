import { Body, Controller, Delete, HttpCode, Post, Put } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { SuggestDto } from '../../ai/suggest.dto'
import { ThrottleAi } from '../../ai/throttle-ai'
import { IdParam } from '../../common/id-param'
import type { AuthUser } from '../auth/auth-user'
import { CurrentUser, Requires } from '../auth/auth.decorators'
import { ReorderColumnsDto, SaveColumnDto } from './columns.dto'
import { ColumnsService } from './columns.service'

@ApiTags('Columnas')
@ApiBearerAuth()
@Controller()
export class ColumnsController {
  constructor(private readonly columns: ColumnsService) {}

  @Requires('create-columns')
  @Post('boards/:boardId/columns')
  create(@IdParam('boardId') boardId: number, @Body() input: SaveColumnDto, @CurrentUser() user: AuthUser) {
    return this.columns.create(boardId, input, user)
  }

  /** Propone columnas con IA. No guarda nada. */
  @Requires('create-columns')
  @ThrottleAi()
  @HttpCode(200)
  @Post('boards/:boardId/columns/generate-with-ai')
  suggest(@IdParam('boardId') boardId: number, @Body() { prompt }: SuggestDto, @CurrentUser() user: AuthUser) {
    return this.columns.suggest(boardId, prompt, user)
  }

  @Requires('reorder-columns')
  @HttpCode(204)
  @Put('columns/reorder')
  reorder(@Body() { items }: ReorderColumnsDto, @CurrentUser() user: AuthUser) {
    return this.columns.reorder(items, user)
  }

  @Requires('edit-columns')
  @Put('columns/:id')
  update(@IdParam() id: number, @Body() input: SaveColumnDto, @CurrentUser() user: AuthUser) {
    return this.columns.update(id, input, user)
  }

  /** Elimina la columna con sus tareas. */
  @Requires('delete-columns')
  @HttpCode(204)
  @Delete('columns/:id')
  remove(@IdParam() id: number, @CurrentUser() user: AuthUser) {
    return this.columns.remove(id, user)
  }
}
