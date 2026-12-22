import { ValidationPipe } from '@nestjs/common'
import type { NestExpressApplication } from '@nestjs/platform-express'
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger'
import helmet from 'helmet'
import { ENV, type Env } from './config/env'
import { RealtimeAdapter } from './realtime/realtime.adapter'

/** Configuración HTTP compartida por el servidor y las pruebas. */
export const configureApp = (app: NestExpressApplication): Env => {
  const env = app.get<Env>(ENV)

  app.set('trust proxy', env.TRUST_PROXY)
  app.use(helmet())
  app.enableCors({ origin: env.CORS_ORIGINS })
  app.useWebSocketAdapter(new RealtimeAdapter(app, env.CORS_ORIGINS))
  app.setGlobalPrefix('api')
  // Un campo que no está en el DTO se rechaza, en lugar de llegar a la base.
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
  app.enableShutdownHooks()

  const document = new DocumentBuilder()
    .setTitle('Kanban Board API')
    .setDescription('Tableros, tareas, comentarios, roles y notificaciones. Cada equipo ve solo sus datos.')
    .setVersion('1.0')
    .addBearerAuth()
    .build()
  SwaggerModule.setup('api/docs', app, () => SwaggerModule.createDocument(app, document))

  return env
}
