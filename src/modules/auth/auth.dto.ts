import { IsString, MaxLength, MinLength } from 'class-validator'
import { Email, Text } from '../../common/validation'

export class LoginDto {
  @Email()
  email: string

  @IsString({ message: 'La contraseña no es válida' })
  @MaxLength(72, { message: 'La contraseña no es válida' })
  password: string
}

export class RegisterDto {
  @Text('Nombre')
  name: string

  @Text('Apellido')
  lastName: string

  @Email()
  email: string

  @Text('Teléfono', 40)
  phone: string

  // bcrypt ignora lo que pasa de 72 bytes.
  @IsString({ message: 'La contraseña no es válida' })
  @MinLength(6, { message: 'La contraseña tiene que tener al menos 6 caracteres' })
  @MaxLength(72, { message: 'La contraseña admite hasta 72 caracteres' })
  password: string
}
