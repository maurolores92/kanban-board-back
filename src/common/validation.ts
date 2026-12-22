import { applyDecorators } from '@nestjs/common'
import { Transform } from 'class-transformer'
import { IsEmail, IsInt, IsNotEmpty, IsString, Max, MaxLength, Min } from 'class-validator'

const trim = () => Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))

/** Texto obligatorio, sin espacios en los extremos. */
export const Text = (label: string, max = 255) =>
  applyDecorators(
    trim(),
    IsString({ message: `${label}: tiene que ser un texto` }),
    IsNotEmpty({ message: `${label}: es obligatorio` }),
    MaxLength(max, { message: `${label}: admite hasta ${max} caracteres` })
  )

export const Email = () =>
  applyDecorators(
    Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toLowerCase() : value)),
    IsEmail({}, { message: 'El email no es válido' }),
    MaxLength(255)
  )

/** Clave de otra tabla: evita que un número fuera de rango llegue a PostgreSQL. */
export const Id = (options: { each?: boolean } = {}) =>
  applyDecorators(IsInt(options), Min(1, options), Max(2 ** 31 - 1, options))
