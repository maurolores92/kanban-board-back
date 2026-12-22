import { OmitType, PartialType } from '@nestjs/swagger'
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator'
import { Email, Id, Text } from '../../common/validation'

export class CreateUserDto {
  @Text('Nombre')
  name: string

  @Text('Apellido')
  lastName: string

  @Email()
  email: string

  @IsOptional()
  @Text('Teléfono', 40)
  phone?: string | null

  @IsString({ message: 'La contraseña no es válida' })
  @MinLength(6, { message: 'La contraseña tiene que tener al menos 6 caracteres' })
  @MaxLength(72, { message: 'La contraseña admite hasta 72 caracteres' })
  password: string

  @IsOptional()
  @Id()
  roleId?: number | null
}

export class UpdateUserDto extends PartialType(OmitType(CreateUserDto, ['password'])) {}
