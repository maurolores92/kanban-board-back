import { Text } from '../common/validation'

export class SuggestDto {
  /** Descripción libre de lo que se necesita. */
  @Text('Descripción', 2000)
  prompt: string
}
