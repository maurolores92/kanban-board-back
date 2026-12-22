import { ArrayMaxSize, IsArray, IsOptional } from 'class-validator'
import { Id, Text } from '../../common/validation'

export class SaveCommentDto {
  @Text('Comentario', 2000)
  content: string

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @Id({ each: true })
  mentionedUserIds?: number[]
}
