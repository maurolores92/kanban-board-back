import type { NestExpressApplication } from '@nestjs/platform-express'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { Task } from '../src/modules/tasks/task.model'
import { createApp, createBoard, createOwner, getLayout, type BoardFixture, type Session } from './helpers'

let app: NestExpressApplication
let owner: Session
let board: BoardFixture
beforeAll(async () => void (app = await createApp()))
afterAll(() => app.close())
beforeEach(async () => {
  owner = await createOwner(app)
  board = await createBoard(owner)
})

const move = (task: number, column: number, position: number, status = 200) =>
  owner.put(`/tasks/${board.tasks[task]}/move`, { boardColumnId: board.columns[column], position }, status)

describe('mover tareas', () => {
  it('reordena dentro de la columna', async () => {
    await move(0, 0, 2)
    expect(await getLayout(owner, board.id)).toEqual([['dos', 'tres', 'uno'], [], []])

    await move(0, 0, 0)
    expect(await getLayout(owner, board.id)).toEqual([['uno', 'dos', 'tres'], [], []])
  })

  it('pasa a otra columna y renumera las dos', async () => {
    await move(0, 1, 0)
    await move(2, 1, 0)

    expect(await getLayout(owner, board.id)).toEqual([['dos'], ['tres', 'uno'], []])
  })

  it('acepta una posición mayor a la cantidad de tareas', async () => {
    await move(1, 2, 99)

    expect(await getLayout(owner, board.id)).toEqual([['uno', 'tres'], [], ['dos']])
  })

  it('mantiene el orden aunque lleguen muchos movimientos a la vez', async () => {
    // Más pedidos simultáneos que conexiones disponibles.
    await Promise.all(Array.from({ length: 30 }, (_, index) => move(index % 3, (index * 7) % 3, index % 2)))

    const layout = await getLayout(owner, board.id)
    expect(layout.flat().sort()).toEqual(['dos', 'tres', 'uno'])
  })

  it('no mueve a otro tablero', async () => {
    const other = await createBoard(owner)

    await owner.put(`/tasks/${board.tasks[0]}/move`, { boardColumnId: other.columns[0], position: 0 }, 400)
  })
})

describe('tableros y columnas', () => {
  it('reordena tableros y agrega los nuevos al final', async () => {
    const second = await createBoard(owner)
    await owner.put('/boards/reorder', { boardIds: [second.id, board.id] }, 204)
    const third = await owner.post('/boards', { name: 'Nuevo' })

    const boards = (await owner.get('/boards')) as unknown as { id: number }[]
    expect(boards.map(({ id }) => id)).toEqual([second.id, board.id, third.id])
  })

  it('reordena columnas', async () => {
    const [a, b, c] = board.columns
    const items = [c, a, b].map((id, position) => ({ id, position }))
    await owner.put('/columns/reorder', { items }, 204)

    const { columns } = await owner.get(`/boards/${board.id}`)
    expect((columns as { id: number }[]).map(({ id }) => id)).toEqual([c, a, b])
  })

  it('elimina en cascada', async () => {
    await owner.post(`/tasks/${board.tasks[0]}/comments`, { content: 'Hola' })
    await owner.remove(`/boards/${board.id}`)

    await owner.get(`/tasks/${board.tasks[0]}`, 404)
    expect(await Task.count({ where: { tenantId: owner.user.id as number } })).toBe(0)
  })

  it('rechaza un nombre vacío', async () => {
    const { message } = await owner.post('/boards', { name: '   ' }, 400)

    expect(message).toContain('Nombre: es obligatorio')
  })
})

describe('datos de la tarea', () => {
  it('guarda prioridad, vencimiento y descripciones largas', async () => {
    const input = { priority: 'high', dueDate: '2027-02-28', description: 'x'.repeat(3000) }

    expect(await owner.put(`/tasks/${board.tasks[0]}`, input)).toMatchObject(input)
    expect(await owner.put(`/tasks/${board.tasks[0]}`, { priority: null, dueDate: null })).toMatchObject({
      priority: null,
      dueDate: null,
      description: input.description
    })
  })

  it('rechaza fechas y prioridades inválidas', async () => {
    for (const input of [{ dueDate: '2027-02-30' }, { dueDate: '28/02/2027' }, { priority: 'urgente' }]) {
      await owner.put(`/tasks/${board.tasks[0]}`, input, 400)
    }
  })
})
