import { Module } from '@nestjs/common';
import { LiberarEmpresaService } from '../../application/auth/services/liberar-empresa.service';
import { ACCESS_TOKEN_VERIFIER, UNIT_OF_WORK, } from '../../application/auth/auth.tokens';
import { JwtAccessTokenVerifier } from '../../infrastructure/auth/jwt-access-token-verifier';
import { PrismaUnitOfWork } from '../../infrastructure/database/prisma/prisma-unit-of-work';
import { AuthGuard } from '../../infrastructure/auth/guards/auth.guard';
import { RolesGuard } from '../../infrastructure/auth/guards/roles.guard';
import { SuspenderEmpresaService } from '../../application/auth/services/suspender-empresa.service';
import { ListarEmpresasService } from '../../application/auth/services/listar-empresas.service';
import { AdminController } from './admin.controller';
import { ConfigurarLimiteDiarioService } from '../../application/auth/services/configurar-limite-diario.service';
import { ListarCadastrosService } from '../../application/auth/services/listar-cadastros.service';
import { AdminCadastrosController } from './admin-cadastros.controller';
import { BuscarDetalheCadastroService } from '../../application/auth/services/buscar-detalhe-cadastro.service';
import { AdminDocumentosController } from './admin-documentos.controller';
import { DocumentosProcessamentoModule } from '../documentos/documentos-processamento.module';
import { loadEnv } from '../../config/env';
import { FetchHttpClient } from '../../infrastructure/providers/fetch-http.client';
import { GoogleGeocodingProvider } from '../../infrastructure/providers/google-geocoding.provider';
import { AprovarCadastroService } from '../../application/auth/services/aprovar-cadastro.service';
import type { UnitOfWork } from '../../domain/repositories/unit-of-work';

@Module({
    controllers: [AdminController, AdminCadastrosController, AdminDocumentosController],
    providers: [
        ListarCadastrosService,
        LiberarEmpresaService,
        SuspenderEmpresaService,
        ListarEmpresasService,
        AuthGuard,
        RolesGuard,
        ConfigurarLimiteDiarioService,
        BuscarDetalheCadastroService,

        {
            provide: AprovarCadastroService,
            useFactory: (
                unitOfWork: UnitOfWork,
                geocodingProvider: GoogleGeocodingProvider,
            ) =>
                new AprovarCadastroService(
                    unitOfWork,
                    geocodingProvider,
                ),
            inject: [UNIT_OF_WORK, GoogleGeocodingProvider],
        },

        FetchHttpClient,

        {
            provide: GoogleGeocodingProvider,
            useFactory: (httpClient: FetchHttpClient) => {
                const env = loadEnv();

                if (!env.GOOGLE_MAPS_API_KEY) {
                    throw new Error('A variável GOOGLE_MAPS_API_KEY não foi configurada.');
                }

                return new GoogleGeocodingProvider(
                    httpClient,
                    env.GOOGLE_MAPS_API_KEY,
                );
            },
            inject: [FetchHttpClient],
        },

        {
            provide: UNIT_OF_WORK,
            useExisting: PrismaUnitOfWork,
        },

        {
            provide: ACCESS_TOKEN_VERIFIER,
            useClass: JwtAccessTokenVerifier,
        },
    ],
    imports: [DocumentosProcessamentoModule],
})
export class AdminModule { }