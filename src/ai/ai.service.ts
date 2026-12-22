import { BadGatewayException, Inject, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common'
import { z } from 'zod'
import { ENV, type Env } from '../config/env'

const COMPLETIONS_URL = 'https://api.groq.com/openai/v1/chat/completions'
const TIMEOUT_MS = 20_000

const completionSchema = z.object({ choices: z.array(z.object({ message: z.object({ content: z.string() }) })).min(1) })

/** Extrae el primer array JSON de la respuesta: el modelo a veces lo rodea de texto. */
export const extractJsonArray = (text: string): unknown[] => {
  const parsed: unknown = JSON.parse(text.slice(text.indexOf('['), text.lastIndexOf(']') + 1))
  if (!Array.isArray(parsed)) throw new Error('La respuesta no es un array')

  return parsed
}

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name)

  constructor(@Inject(ENV) private readonly env: Env) {}

  /** Pide una lista al modelo y devuelve solo los elementos que cumplen el esquema. */
  async suggest<T>(instructions: string, prompt: string, item: z.ZodType<T>, limit: number): Promise<T[]> {
    if (!this.env.GROQ_API_KEY) throw new ServiceUnavailableException('Las sugerencias con IA no están configuradas')

    let suggestions: T[] = []
    try {
      suggestions = extractJsonArray(await this.complete(instructions, prompt))
        .map(value => item.safeParse(value))
        .flatMap(result => (result.success ? [result.data] : []))
        .slice(0, limit)
    } catch (error) {
      this.logger.error(`Falló la sugerencia: ${error instanceof Error ? error.message : String(error)}`)
    }
    if (!suggestions.length) {
      throw new BadGatewayException('La IA no pudo generar sugerencias. Probá describirlo de otra manera.')
    }

    return suggestions
  }

  private async complete(system: string, prompt: string) {
    const response = await fetch(COMPLETIONS_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.env.GROQ_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: this.env.GROQ_MODEL,
        temperature: 0.4,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: prompt }
        ]
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS)
    })
    if (!response.ok) throw new Error(`Groq respondió ${response.status}`)

    return completionSchema.parse(await response.json()).choices[0].message.content
  }
}
