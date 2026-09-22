import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { LoginThrottlerGuard } from '../../infrastructure/auth/guards/login-throttler.guard';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { LoginService } from '../../application/auth/services/login.service';
import { LogoutService } from '../../application/auth/services/logout.service';
import { RefreshTokenService } from '../../application/auth/services/refresh-token.service';
import { LoginDto } from './dto/login.dto';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly loginService: LoginService,
    private readonly logoutService: LogoutService,
    private readonly refreshTokenService: RefreshTokenService,
  ) {}

  @Get('csrf')
  async csrf(@Res({ passthrough: true }) reply: FastifyReply) {
    const csrfToken = await reply.generateCsrf();

    return {
      data: {
        csrfToken,
      },
    };
  }

  @UseGuards(LoginThrottlerGuard)
  @Throttle({
    default: {
      limit: 5,
      ttl: 60_000,
    },
  })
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

  @Post('refresh')
  async refresh(
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const refreshToken = request.cookies?.refresh_token;

    if (!refreshToken) {
      throw new Error('Refresh token não informado.');
    }

    const resultado = await this.refreshTokenService.executar({
      refreshToken,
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
        message: 'Sessão renovada com sucesso.',
      },
    };
  }

  @Post('logout')
  async logout(
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const refreshToken = request.cookies?.refresh_token;

    if (refreshToken) {
      await this.logoutService.executar({
        refreshToken,
      });
    }

    reply.clearCookie('access_token', {
      httpOnly: true,
      path: '/',
    });

    reply.clearCookie('refresh_token', {
      httpOnly: true,
      path: '/',
    });

    return {
      data: {
        message: 'Logout realizado com sucesso.',
      },
    };
  }

  @Get('me')
  async me(@Req() request: FastifyRequest) {
    return {
      data: request.user,
    };
  }
}
