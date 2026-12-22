import { Module } from '@nestjs/common'
import { JwtModule } from '@nestjs/jwt'
import { ENV, type Env } from '../../config/env'
import { AuthController } from './auth.controller'
import { AuthService } from './auth.service'
import { SessionService } from './session.service'

@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [ENV],
      useFactory: (env: Env) => ({
        secret: env.JWT_SECRET_KEY,
        signOptions: { expiresIn: '24h', algorithm: 'HS256' },
        verifyOptions: { algorithms: ['HS256'] }
      })
    })
  ],
  controllers: [AuthController],
  providers: [AuthService, SessionService],
  exports: [SessionService]
})
export class AuthModule {}
