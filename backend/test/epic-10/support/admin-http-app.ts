import { ValidationPipe } from '@nestjs/common';
import {
  FastifyAdapter,
  type NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import fastifyCookie from '@fastify/cookie';
import { jest } from '@jest/globals';

import { EMAIL_SENDER } from '../../../src/application/alertas/alertas.tokens';
import { GEOCODING_PROVIDER } from '../../../src/application/auth/auth.tokens';
import { DOCUMENT_STORAGE } from '../../../src/application/documentos/documentos.tokens';
import type { DocumentStoragePort } from '../../../src/application/documentos/ports/document-storage.port';
import { AppModule } from '../../../src/app.module';
import { configureApiVersioning } from '../../../src/common/http/api-versioning';
import type { GeocodingProvider } from '../../../src/domain/empresas/geocoding.provider';
import type { UsuarioEntity } from '../../../src/domain/entities/usuario.entity';
import { EscopoSessao } from '../../../src/domain/enums';
import { JwtAccessTokenService } from '../../../src/infrastructure/auth/jwt-access-token.service';
import { PrismaUnitOfWork } from '../../../src/infrastructure/database/prisma/prisma-unit-of-work';
import { PrismaService } from '../../../src/infrastructure/database/prisma/prisma.service';
import { FakeEmailSender } from '../../../src/infrastructure/providers/fake-email-sender';
import { FakeUnitOfWork } from '../../../src/testing/fakes/fake-unit-of-work';

export type RespostaHttp = {
  status: number;
  corpo: any; // eslint-disable-line @typescript-eslint/no-explicit-any
};

export type AppAdminHttp = {
  app: NestFastifyApplication;
  unitOfWork: FakeUnitOfWork;
  email: FakeEmailSender;
  geocode: jest.Mock<GeocodingProvider['geocode']>;
  gerarUrlAssinada: jest.Mock<DocumentStoragePort['gerarUrlAssinada']>;
  /** Cria uma sessão válida para o usuário e devolve o cookie de acesso. */
  autenticar(
    usuario: UsuarioEntity,
    escopo?: EscopoSessao,
  ): Promise<string>;
  requisitar(opcoes: {
    metodo: 'GET' | 'POST' | 'PATCH';
    url: string;
    cookie?: string;
    corpo?: unknown;
  }): Promise<RespostaHttp>;
  fechar(): Promise<void>;
};

/**
 * Sobe a aplicação inteira (AppModule, guards, pipes, filtro de erros e
 * versionamento reais). Só troca as bordas: banco em memória, e-mail,
 * geocodificação e armazenamento.
 */
export async function criarAppAdminHttp(): Promise<AppAdminHttp> {
  process.env.NODE_ENV = 'test';
  process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/test';
  process.env.MPE_MAPPING_API_URL ??= 'http://localhost:9';
  process.env.OPEN_CNPJ_API_URL ??= 'https://api.exemplo.com';
  process.env.JWT_SECRET = 'segredo-de-teste-com-mais-de-32-caracteres';
  process.env.JWT_ISSUER = 'atlas-teste';
  process.env.JWT_AUDIENCE = 'atlas-teste';
  delete process.env.REDIS_URL;

  const unitOfWork = new FakeUnitOfWork();
  const email = new FakeEmailSender();

  const geocode = jest
    .fn<GeocodingProvider['geocode']>()
    .mockResolvedValue({ latitude: -3.73, longitude: -38.52 });

  const gerarUrlAssinada = jest
    .fn<DocumentStoragePort['gerarUrlAssinada']>()
    .mockResolvedValue({ url: 'https://exemplo.test/assinada?sig=abc' });

  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PrismaService)
    .useValue({
      $connect: jest.fn(),
      $disconnect: jest.fn(),
      checkConnection: jest.fn(),
    })
    .overrideProvider(PrismaUnitOfWork)
    .useValue(unitOfWork)
    .overrideProvider(EMAIL_SENDER)
    .useValue(email)
    .overrideProvider(GEOCODING_PROVIDER)
    .useValue({ geocode })
    .overrideProvider(DOCUMENT_STORAGE)
    .useValue({ gerarUrlAssinada })
    .compile();

  const app = moduleRef.createNestApplication<NestFastifyApplication>(
    new FastifyAdapter(),
  );

  await app.register(fastifyCookie, {
    secret: 'cookie-de-teste-com-mais-de-32-caracteres',
  });

  configureApiVersioning(app);

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  await app.init();
  await app.getHttpAdapter().getInstance().ready();

  const assinador = new JwtAccessTokenService();

  return {
    app,
    unitOfWork,
    email,
    geocode,
    gerarUrlAssinada,

    async autenticar(usuario, escopo) {
      const sessao = await unitOfWork.sessoes.criar({
        usuarioId: usuario.id,
        refreshTokenHash: `hash-${usuario.id}`,
        expiraEm: new Date(Date.now() + 60 * 60 * 1000),
      });

      const token = await assinador.gerar({
        sub: usuario.id,
        perfil: usuario.perfil,
        sid: sessao.id,
        ...(escopo ? { escopo } : {}),
      });

      return `access_token=${token}`;
    },

    async requisitar({ metodo, url, cookie, corpo }) {
      const resposta = await app.getHttpAdapter().getInstance().inject({
        method: metodo,
        url,
        headers: cookie ? { cookie } : {},
        ...(corpo === undefined ? {} : { payload: corpo as object }),
      });

      let json: unknown = null;

      try {
        json = resposta.json();
      } catch {
        json = resposta.body;
      }

      return { status: resposta.statusCode, corpo: json };
    },

    async fechar() {
      await app.close();
    },
  };
}
