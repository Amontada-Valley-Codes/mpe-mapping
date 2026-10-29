import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { LoggerModule } from 'nestjs-pino';
import { ThrottlerModule } from '@nestjs/throttler';
import { EmpresasModule } from './presentation/empresas/empresas.module';
import { MpeCadastroModule } from './presentation/mpe/mpe-cadastro.module';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { GlobalExceptionFilter } from './common/filters/global-exception.filter';
import { DatabaseModule } from './infrastructure/database/database.module';
import { HealthModule } from './health/health.module';
import { AuthModule } from './presentation/auth/auth.module';
import { PrismaModule } from './infrastructure/database/prisma/prisma.module';
import { DashboardModule } from './presentation/dashboard/dashboard.module';
import { AlertasModule } from './presentation/alertas/alertas.module';
import { PingController } from './health/ping.controller';
import { DocumentosModule } from './presentation/documentos/documentos.module';

@Module({
  imports: [
    PrismaModule,
    LoggerModule.forRoot({
      pinoHttp: {
        level:
          process.env.NODE_ENV === 'production'
            ? 'info'
            : 'debug',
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
    DocumentosModule,
    AlertasModule,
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