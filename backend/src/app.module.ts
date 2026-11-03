import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { LoggerModule } from 'nestjs-pino';
import { ThrottlerModule } from '@nestjs/throttler';
import { EmpresasModule } from './presentation/empresas/empresas.module';
import { MpeCadastroModule } from './presentation/mpe/mpe-cadastro.module';
import { AppController } from './app.controller';
import { AppService } from './app.service';

import { logCompacto, logRedaction } from './config/log-redaction';
import { GlobalExceptionFilter } from './common/filters/global-exception.filter';
import { DatabaseModule } from './infrastructure/database/database.module';
import { HealthModule } from './health/health.module';
import { AuthModule } from './presentation/auth/auth.module';
import { PrismaModule } from './infrastructure/database/prisma/prisma.module';
import { DashboardModule } from './presentation/dashboard/dashboard.module';
import { ContaEmpresaModule } from './presentation/conta-empresa/conta-empresa.module';
import { ChamadosModule } from './presentation/chamados/chamados.module';
import { PlanosModule } from './presentation/planos/planos.module';
import { CadastroLeveModule } from './presentation/cadastro-leve/cadastro-leve.module';
import { AssinaturasModule } from './presentation/assinaturas/assinaturas.module';
import { AlertasModule } from './presentation/alertas/alertas.module';
import { PingController } from './health/ping.controller';
import { DocumentosModule } from './presentation/documentos/documentos.module';
import { AdminModule } from './presentation/admin/admin.module';

@Module({
  imports: [
    PrismaModule,
    LoggerModule.forRoot({
      pinoHttp: {
        level:
          process.env.NODE_ENV === 'production'
            ? 'info'
            : 'debug',
        redact: logRedaction,
        ...logCompacto,
      },
    }),

    ThrottlerModule.forRoot([
      {
        ttl: 60_000,
        limit: 5,
      },
    ]),

    DatabaseModule,
    HealthModule,
    AuthModule,
    EmpresasModule,
    MpeCadastroModule,
    DashboardModule,
    ContaEmpresaModule,
    ChamadosModule,
    PlanosModule,
    CadastroLeveModule,
    AssinaturasModule,
    DocumentosModule,
    AlertasModule,
    AdminModule,
  ],

  controllers: [
    AppController,
    PingController,
  ],

  providers: [
    AppService,
    {
      provide: APP_FILTER,
      useClass: GlobalExceptionFilter,
    },
  ],
})
export class AppModule { }