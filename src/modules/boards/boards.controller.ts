import { Body, Controller, Delete, Get, HttpCode, Post, Put } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { SuggestDto } from '../../ai/suggest.dto'
import { ThrottleAi } from '../../ai/throttle-ai'
import { IdParam } from '../../common/id-param'
import type { AuthUser } from '../auth/auth-user'
import { CurrentUser, Requires } from '../auth/auth.decorators'
import { ReorderBoardsDto, SaveBoardDto } from './boards.dto'
import { BoardsService } from './boards.service'

@ApiTags('Tableros')
@ApiBearerAuth()
@Controller('boards')
export class BoardsController {
  constructor(private readonly boards: BoardsService) {}

  @Requires('view-boards', 'view-dashboard')
  @Get()
  findAll(@CurrentUser() user: AuthUser) {
    return this.boards.findAll(user)
  }

  /** Tablero con sus columnas y tareas. */
  @Requires('view-boards', 'view-dashboard')
  @Get(':id')
  findOne(@IdParam() id: number, @CurrentUser() user: AuthUser) {
    return this.boards.findDetail(id, user)
  }

  @Requires('create-boards')
  @Post()
  create(@Body() input: SaveBoardDto, @CurrentUser() user: AuthUser) {
    return this.boards.create(input, user)
  }

  /** Propone nombres de tableros con IA. No guarda nada. */
  @Requires('create-boards')
  @ThrottleAi()
  @HttpCode(200)
  @Post('generate-with-ai')
  suggest(@Body() { prompt }: SuggestDto) {
    return this.boards.suggest(prompt)
  }

  @Requires('edit-boards')
  @HttpCode(204)
  @Put('reorder')
  reorder(@Body() { boardIds }: ReorderBoardsDto, @CurrentUser() user: AuthUser) {
    return this.boards.reorder(boardIds, user)
  }

  @Requires('edit-boards')
  @Put(':id')
  update(@IdParam() id: number, @Body() input: SaveBoardDto, @CurrentUser() user: AuthUser) {
    return this.boards.update(id, input, user)
  }

  @Requires('delete-boards')
  @HttpCode(204)
  @Delete(':id')
  remove(@IdParam() id: number, @CurrentUser() user: AuthUser) {
    return this.boards.remove(id, user)
  }
}
