import type { NestExpressApplication } from '@nestjs/platform-express'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { hashPassword } from '../src/modules/auth/password'
import { Users } from '../src/modules/users/user.model'
import { createApp, createClient, createOwner, PASSWORD, uniqueEmail } from './helpers'

let app: NestExpressApplication
beforeAll(async () => void (app = await createApp()))
afterAll(() => app.close())

describe('sesión', () => {
  it('registra, inicia sesión y devuelve los permisos sin exponer la contraseña', async () => {
    const owner = await createOwner(app)
    const { user } = await createClient(app).post('/auth/login', { email: owner.email, password: PASSWORD }, 200)

    expect(user).toEqual(await owner.get('/auth/me'))
    expect(user).toMatchObject({ role: 'admin', isAdmin: true, tenantId: owner.user.id })
    expect((user.permissions as { slug: string }[]).map(({ slug }) => slug)).toContain('move-tasks')
    expect(JSON.stringify(user)).not.toContain('password')
  })

  it('no distingue mayúsculas ni espacios en el email', async () => {
    const { email } = await createOwner(app)

    await createClient(app).post('/auth/login', { email: ` ${email.toUpperCase()} `, password: PASSWORD }, 200)
  })

  it('responde lo mismo si falla el email o la contraseña', async () => {
    const { email } = await createOwner(app)
    const wrongPassword = await createClient(app).post('/auth/login', { email, password: 'otra-clave' }, 401)
    const unknownEmail = await createClient(app).post(
      '/auth/login',
      { email: uniqueEmail(), password: 'otra-clave' },
      401
    )

    expect(wrongPassword).toEqual(unknownEmail)
  })

  it('no permite dos cuentas con el mismo email, ni siquiera a la vez', async () => {
    const input = { name: 'A', lastName: 'B', email: uniqueEmail(), phone: '1', password: PASSWORD }
    const results = await Promise.allSettled([1, 2, 3].map(() => createClient(app).post('/auth/register', input)))

    expect(results.filter(({ status }) => status === 'fulfilled')).toHaveLength(1)
    for (const result of results) if (result.status === 'rejected') expect(String(result.reason)).toContain('409')
  })

  it('no acepta campos que no corresponden, como un rol elegido por quien se registra', async () => {
    const input = { name: 'A', lastName: 'B', email: uniqueEmail(), phone: '1', password: PASSWORD, roleId: 1 }

    await createClient(app).post('/auth/register', input, 400)
  })

  it('cierra las sesiones abiertas al cambiar la contraseña', async () => {
    const owner = await createOwner(app)
    const inTwoSeconds = new Date(Date.now() + 2000)
    await Users.update(
      { password: await hashPassword('clave-nueva'), passwordChangedAt: inTwoSeconds },
      { where: { id: owner.user.id as number } }
    )

    await owner.get('/auth/me', 401)
  })

  it('pide sesión en todos los endpoints salvo los públicos', async () => {
    const anonymous = createClient(app)
    const paths = [
      '/auth/me',
      '/boards',
      '/boards/1',
      '/tasks/1',
      '/users/all',
      '/role',
      '/permissions',
      '/notifications/me'
    ]
    for (const path of paths) await anonymous.get(path, 401)
    await createClient(app, 'token.inventado.x').get('/boards', 401)

    expect(await anonymous.get('/health')).toEqual({ status: 'ok' })
  })
})
