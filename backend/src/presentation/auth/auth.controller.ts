import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';

import {
  ApiBody,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';

import { Throttle } from '@nestjs/throttler';

import type {
  FastifyReply,
  FastifyRequest,
} from 'fastify';

import { LoginService } from '../../application/auth/services/login.service';
import { LogoutService } from '../../application/auth/services/logout.service';
import { RefreshTokenService } from '../../application/auth/services/refresh-token.service';

import { LoginThrottlerGuard } from '../../infrastructure/auth/guards/login-throttler.guard';

import { SessaoInvalidaError } from '../../domain/errors/sessao-invalida.error';

import { LoginDto } from './dto/login.dto';

/** Grava os cookies HttpOnly da sessão (login e renovação usam as mesmas opções). */
function definirCookiesDeSessao(
  reply: FastifyReply,
  tokens: { accessToken: string; refreshToken: string },
): void {
  const sameSite =
    process.env.COOKIE_SAME_SITE === 'strict'
      ? 'strict'
      : process.env.COOKIE_SAME_SITE === 'none'
        ? 'none'
        : 'lax';

  const opcoes = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite,
    path: '/',
  } as const;

  reply.setCookie('access_token', tokens.accessToken, opcoes);
  reply.setCookie('refresh_token', tokens.refreshToken, opcoes);
}

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly loginService: LoginService,
    private readonly logoutService: LogoutService,
    private readonly refreshTokenService: RefreshTokenService,
  ) {}

  @Get('csrf')
  @ApiOperation({
    summary: 'Obter token CSRF',
    description:
      'Gera um token CSRF utilizado para proteger as requisições contra ataques CSRF.',
  })
  @ApiResponse({
    status: 200,
    description: 'Token CSRF gerado com sucesso.',
    schema: {
      type: 'object',
      example: {
        data: {
          csrfToken: 'eyJhbGciOiJIUzI1NiJ9...',
        },
      },
    },
  })
  async csrf(
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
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
@ApiOperation({
  summary: 'Realizar login',
  description:
    'Autentica o usuário utilizando e-mail e senha e cria uma sessão através de cookies HttpOnly.',
})
@ApiBody({ type: LoginDto })
@ApiResponse({
  status: 200,
  description: 'Login realizado com sucesso.',
  schema: {
    type: 'object',
    example: {
      data: {
        id: 'cm123456789',
        perfil: 'ADMIN',
        status: 'ATIVO',
      },
    },
  },
})
@ApiResponse({
  status: 400,
  description: 'Dados enviados são inválidos.',
})
@ApiResponse({
  status: 401,
  description:
    'Credenciais inválidas ou usuário não autorizado.',
})
@ApiResponse({
  status: 429,
  description:
    'Limite de tentativas de login excedido.',
})
  async login(
    @Body() body: LoginDto,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const resultado =
      await this.loginService.executar({
        email: body.email,
        senha: body.senha,
      });

    definirCookiesDeSessao(reply, resultado);

    return {
      data: {
        id: resultado.usuario.id,
        perfil: resultado.usuario.perfil,
        status: resultado.usuario.status,
      },
    };
  }

  @Post('refresh')
  @ApiOperation({
    summary: 'Renovar sessão',
    description:
      'Renova a sessão utilizando o refresh token armazenado no cookie HttpOnly.',
  })
  @ApiResponse({
    status: 200,
    description: 'Sessão renovada com sucesso.',
    schema: {
      type: 'object',
      example: {
        data: {
          message: 'Sessão renovada com sucesso.',
        },
      },
    },
  })
  @ApiResponse({
    status: 401,
    description:
      'Refresh token inválido, expirado ou não informado.',
  })
  async refresh(
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const refreshToken =
      request.cookies?.refresh_token;

    if (!refreshToken) {
      throw new SessaoInvalidaError(
        'Refresh token não informado.',
      );
    }

    const resultado =
      await this.refreshTokenService.executar({
        refreshToken,
      });

    definirCookiesDeSessao(reply, resultado);

    return {
      data: {
        message:
          'Sessão renovada com sucesso.',
      },
    };
  }

  @Post('logout')
  @ApiOperation({
    summary: 'Encerrar sessão',
    description:
      'Encerra a sessão atual, invalida o refresh token e remove os cookies de autenticação.',
  })
  @ApiResponse({
    status: 200,
    description:
      'Logout realizado com sucesso.',
    schema: {
      type: 'object',
      example: {
        data: {
          message:
            'Logout realizado com sucesso.',
        },
      },
    },
  })
  async logout(
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const refreshToken =
      request.cookies?.refresh_token;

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
        message:
          'Logout realizado com sucesso.',
      },
    };
  }

  @Get('me')
  @ApiOperation({
    summary: 'Obter usuário autenticado',
    description:
      'Retorna os dados do usuário autenticado através da sessão atual.',
  })
  @ApiResponse({
    status: 200,
    description:
      'Dados do usuário autenticado retornados com sucesso.',
    schema: {
      type: 'object',
      example: {
        data: {
          id: 'cm123456789',
          perfil: 'ADMIN',
          status: 'ATIVO',
        },
      },
    },
  })
  @ApiResponse({
    status: 401,
    description: 'Usuário não autenticado.',
  })
  async me(
    @Req() request: FastifyRequest,
  ) {
    return {
      data: request.user,
    };
  }
}