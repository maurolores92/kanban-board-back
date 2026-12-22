import type { NestExpressApplication } from '@nestjs/platform-express'
import request from 'supertest'
import { Sequelize } from 'sequelize-typescript'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { extractJsonArray } from '../src/ai/ai.service'
import { ENV, parseEnv, type Env } from '../src/config/env'
import { migrate } from '../src/database/migrator'
import { createApp, createBoard, createOwner, type Session } from './helpers'

let app: NestExpressApplication
let owner: Session
beforeAll(async () => {
  app = await createApp()
  owner = await createOwner(app)
})
afterAll(() => app.close())

describe('sugerencias con IA', () => {
  afterEach(() => vi.unstubAllGlobals())

  const mockAi = (content: string, status = 200) => {
    const fetchMock = vi.fn((_url: string, _options: { body: string }) =>
      Promise.resolve(new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status }))
    )
    vi.stubGlobal('fetch', fetchMock)

    return fetchMock
  }

  it('extrae las tareas y descarta las que no cumplen el formato', async () => {
    const { columns } = await createBoard(owner)
    const fetchMock = mockAi(
      'Acá van:\n[{"name":" Pintar "},{"titulo":"mal"},{"name":"Lijar","description":"La puerta"}]'
    )
    const result = await owner.post(`/columns/${columns[0]}/tasks/generate-with-ai`, { prompt: 'pintar y lijar' }, 200)

    expect(result).toEqual({
      tasks: [
        { name: 'Pintar', description: '' },
        { name: 'Lijar', description: 'La puerta' }
      ]
    })
    // Las instrucciones van separadas del texto de la persona.
    const { messages } = JSON.parse(fetchMock.mock.calls[0][1].body) as {
      messages: { role: string; content: string }[]
    }
    expect(messages.map(({ role }) => role)).toEqual(['system', 'user'])
    expect(messages[1].content).toBe('pintar y lijar')
  })

  it('respeta el máximo de sugerencias', async () => {
    mockAi(JSON.stringify(Array.from({ length: 20 }, (_, index) => `Tablero ${index}`)))
    const { boards } = await owner.post('/boards/generate-with-ai', { prompt: 'muchos' }, 200)

    expect(boards).toHaveLength(5)
  })

  it('informa con claridad si el proveedor falla o responde cualquier cosa', async () => {
    mockAi('', 500)
    await owner.post('/boards/generate-with-ai', { prompt: 'x' }, 502)
    mockAi('No puedo ayudarte con eso')
    await owner.post('/boards/generate-with-ai', { prompt: 'x' }, 502)
  })

  it('avisa si falta la clave', async () => {
    const env = app.get<Env>(ENV)
    const key = env.GROQ_API_KEY
    env.GROQ_API_KEY = undefined
    await owner.post('/boards/generate-with-ai', { prompt: 'x' }, 503).finally(() => (env.GROQ_API_KEY = key))
  })

  it('no confunde un objeto con una lista', () => {
    expect(() => extractJsonArray('{"a":1}')).toThrow()
  })
})

describe('configuración', () => {
  const base = { DATABASE_PASSWORD: 'x', JWT_SECRET_KEY: 'x'.repeat(32) }

  it('no arranca con una clave corta ni sin orígenes en producción', () => {
    expect(() => parseEnv({ ...base, JWT_SECRET_KEY: 'corta' })).toThrow('JWT_SECRET_KEY')
    expect(() => parseEnv({ ...base, NODE_ENV: 'production' })).toThrow('CORS_ORIGINS')
  })

  it('separa los orígenes permitidos', () => {
    expect(parseEnv({ ...base, CORS_ORIGINS: 'https://a.com/, https://b.com' }).CORS_ORIGINS).toEqual([
      'https://a.com',
      'https://b.com'
    ])
  })

  it('responde CORS solo a los orígenes de la lista', async () => {
    const getOrigin = async (origin: string) => {
      const response = await request(app.getHttpServer()).get('/api/health').set('Origin', origin)

      return response.headers['access-control-allow-origin'] as string | undefined
    }

    expect(await getOrigin('http://localhost:3000')).toBe('http://localhost:3000')
    expect(await getOrigin('https://otro-sitio.com')).toBeUndefined()
  })
})

describe('migraciones', () => {
  it('se pueden volver a ejecutar sin cambiar nada', async () => {
    expect(await migrate(app.get(Sequelize))).toEqual([])
  })
})

describe('límite de pedidos', () => {
  it('frena los intentos de inicio de sesión repetidos', async () => {
    vi.stubEnv('NODE_ENV', 'development')
    const limited = await createApp()
    vi.unstubAllEnvs()
    const attempt = async () =>
      (
        await request(limited.getHttpServer())
          .post('/api/auth/login')
          .send({ email: 'nadie@prueba.test', password: 'incorrecta' })
      ).status

    const statuses: number[] = []
    for (let index = 0; index < 11; index++) statuses.push(await attempt())
    await limited.close()

    expect(statuses).toEqual([...Array<number>(10).fill(401), 429])
  })
})
