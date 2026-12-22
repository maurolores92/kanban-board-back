import { PartialType } from '@nestjs/swagger'
import { ArrayUnique, IsArray, IsHexColor, IsOptional, Matches } from 'class-validator'
import { Id, Text } from '../../common/validation'

export class CreateRoleDto {
  @Text('Nombre')
  name: string

  @Text('Identificador')
  @Matches(/^[a-z0-9]+(-[a-z0-9]+)*$/, { message: 'El identificador admite minúsculas, números y guiones' })
  slug: string

  @IsOptional()
  @IsHexColor({ message: 'El color no es válido' })
  color?: string
}

export class UpdateRoleDto extends PartialType(CreateRoleDto) {}

export class AssignPermissionsDto {
  @Id()
  roleId: number

  /** Lista completa: reemplaza a los permisos que tenía el rol. */
  @IsArray()
  @ArrayUnique()
  @Id({ each: true })
  permissionIds: number[]
}
