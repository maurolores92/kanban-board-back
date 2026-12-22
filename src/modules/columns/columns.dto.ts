import { Type } from 'class-transformer'
import { ArrayNotEmpty, ArrayUnique, IsArray, IsInt, IsOptional, Min, ValidateNested } from 'class-validator'
import { Id, Text } from '../../common/validation'

export class SaveColumnDto {
  @Text('Nombre')
  name: string

  /** Si se omite, la columna queda al final. */
  @IsOptional()
  @IsInt()
  @Min(0)
  position?: number
}

export class ColumnPositionDto {
  @Id()
  id: number

  @IsInt()
  @Min(0)
  position: number
}

export class ReorderColumnsDto {
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique((item: ColumnPositionDto) => item.id)
  @ValidateNested({ each: true })
  @Type(() => ColumnPositionDto)
  items: ColumnPositionDto[]
}
