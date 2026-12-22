import { ArrayUnique, IsArray, IsInt, IsOptional, Min } from 'class-validator'
import { Id, Text } from '../../common/validation'

export class SaveBoardDto {
  @Text('Nombre')
  name: string

  /** Si se omite, el tablero queda al final. */
  @IsOptional()
  @IsInt()
  @Min(0)
  position?: number
}

export class ReorderBoardsDto {
  /** Identificadores en el orden deseado. */
  @IsArray()
  @ArrayUnique()
  @Id({ each: true })
  boardIds: number[]
}
