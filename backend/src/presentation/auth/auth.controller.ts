import { Body, Controller, Post, Res } from '@nestjs/common';

import type { FastifyReply } from 'fastify';

import { LoginService } from '../../application/auth/services/login.service';

import { LoginDto } from './dto/login.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly loginService: LoginService) {}

  @Post('login')
  async login(
    @Body() body: LoginDto,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const resultado = await this.loginService.executar({
      email: body.email,
      senha: body.senha,
    });

    const isProduction = process.env.NODE_ENV === 'production';

    const sameSite =
      process.env.COOKIE_SAME_SITE === 'strict'
        ? 'strict'
        : process.env.COOKIE_SAME_SITE === 'none'
          ? 'none'
          : 'lax';

    reply.setCookie('access_token', resultado.accessToken, {
      httpOnly: true,
      secure: isProduction,
      sameSite,
      path: '/',
    });

    reply.setCookie('refresh_token', resultado.refreshToken, {
      httpOnly: true,
      secure: isProduction,
      sameSite,
      path: '/',
    });

    return {
      data: {
        id: resultado.usuario.id,
        perfil: resultado.usuario.perfil,
        status: resultado.usuario.status,
      },
    };
  }
}
