import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { Throttle } from '@nestjs/throttler'
import type { AuthUser } from './auth-user'
import { CurrentUser, Public } from './auth.decorators'
import { LoginDto, RegisterDto } from './auth.dto'
import { AuthService } from './auth.service'

const TEN_PER_MINUTE = { default: { limit: 10, ttl: 60_000 } }

@ApiTags('Sesión')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Throttle(TEN_PER_MINUTE)
  @HttpCode(200)
  @Post('login')
  login(@Body() input: LoginDto) {
    return this.auth.login(input)
  }

  @Public()
  @Throttle(TEN_PER_MINUTE)
  @Post('register')
  register(@Body() input: RegisterDto) {
    return this.auth.register(input)
  }

  /** Persona autenticada, con sus permisos vigentes. */
  @ApiBearerAuth()
  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return user
  }
}
