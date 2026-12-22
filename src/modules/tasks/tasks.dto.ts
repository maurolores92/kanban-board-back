import { OmitType, PartialType } from '@nestjs/swagger'
import { IsIn, IsInt, IsISO8601, IsOptional, IsString, Matches, MaxLength, Min } from 'class-validator'
import { Id, Text } from '../../common/validation'
import { PRIORITIES, type Priority } from './task.model'

export class CreateTaskDto {
  @Text('Título')
  name: string

  @IsOptional()
  @IsString()
  @MaxLength(5000, { message: 'La descripción admite hasta 5000 caracteres' })
  description?: string | null

  @IsOptional()
  @IsIn(PRIORITIES, { message: 'La prioridad tiene que ser low, medium o high' })
  priority?: Priority | null

  /** Fecha con formato AAAA-MM-DD. */
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'La fecha tiene que tener el formato AAAA-MM-DD' })
  @IsISO8601({ strict: true }, { message: 'La fecha no existe' })
  dueDate?: string | null

  @IsOptional()
  @Id()
  assignedUserId?: number | null

  /** Si se omite, la tarea queda al final de la columna. */
  @IsOptional()
  @IsInt()
  @Min(0)
  position?: number
}

export class UpdateTaskDto extends PartialType(OmitType(CreateTaskDto, ['position'])) {}

export class MoveTaskDto {
  @Id()
  boardColumnId: number

  /** Lugar en la columna de destino, contando desde 0 y sin incluir la tarea que se mueve. */
  @IsInt()
  @Min(0)
  position: number
}
