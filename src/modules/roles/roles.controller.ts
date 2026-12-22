import { Body, Controller, Delete, Get, HttpCode, Post, Put } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { IdParam } from '../../common/id-param'
import type { AuthUser } from '../auth/auth-user'
import { CurrentUser, Requires } from '../auth/auth.decorators'
import { AssignPermissionsDto, CreateRoleDto, UpdateRoleDto } from './roles.dto'
import { RolesService } from './roles.service'

@ApiTags('Roles y permisos')
@ApiBearerAuth()
@Controller()
export class RolesController {
  constructor(private readonly roles: RolesService) {}

  /** Roles globales, compartidos por todos los equipos. */
  @Requires('view-roles', 'view-users')
  @Get('users/roles/available')
  findGlobal() {
    return this.roles.findGlobal()
  }

  /** Roles personalizados del equipo. */
  @Requires('view-roles', 'view-users')
  @Get('users/roles/my-roles')
  findCustom(@CurrentUser() user: AuthUser) {
    return this.roles.findCustom(user)
  }

  /** Roles que puede tener un miembro del equipo. */
  @Requires('view-permissions', 'view-users')
  @Get('role')
  findForMembers(@CurrentUser() user: AuthUser) {
    return this.roles.findForMembers(user)
  }

  @Requires('create-roles')
  @Post('users/roles/create')
  create(@Body() input: CreateRoleDto, @CurrentUser() user: AuthUser) {
    return this.roles.create(input, user)
  }

  @Requires('edit-roles')
  @Put('users/roles/:id')
  update(@IdParam() id: number, @Body() input: UpdateRoleDto, @CurrentUser() user: AuthUser) {
    return this.roles.update(id, input, user)
  }

  @Requires('delete-roles')
  @HttpCode(204)
  @Delete('users/roles/:id')
  remove(@IdParam() id: number, @CurrentUser() user: AuthUser) {
    return this.roles.remove(id, user)
  }

  @Requires('view-permissions')
  @Get('permissions')
  findAllPermissions() {
    return this.roles.findAllPermissions()
  }

  @Requires('view-permissions')
  @Get('permissions/role/:id')
  findPermissions(@IdParam() id: number, @CurrentUser() user: AuthUser) {
    return this.roles.findPermissions(id, user)
  }

  @Requires('assign-permissions')
  @HttpCode(204)
  @Post('permissions/assign-to-role')
  assignPermissions(@Body() input: AssignPermissionsDto, @CurrentUser() user: AuthUser) {
    return this.roles.assignPermissions(input, user)
  }
}
