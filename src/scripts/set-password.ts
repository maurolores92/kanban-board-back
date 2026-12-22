import { randomBytes } from 'node:crypto'
import { hashPassword } from '../modules/auth/password'
import { Users } from '../modules/users/user.model'
import { withDatabase } from './with-database'

/** Cambia la contraseña de una cuenta por una al azar y cierra sus sesiones. */
void withDatabase(async () => {
  const email = process.argv[2]?.trim().toLowerCase()
  if (!email) throw new Error('Uso: npm run user:password -- persona@ejemplo.com')

  const password = randomBytes(15).toString('base64url')
  const [updated] = await Users.update(
    { password: await hashPassword(password), passwordChangedAt: new Date() },
    { where: { email } }
  )
  if (!updated) throw new Error(`No hay ninguna cuenta con el email ${email}`)

  console.log(`Contraseña nueva de ${email}: ${password}`)
})
