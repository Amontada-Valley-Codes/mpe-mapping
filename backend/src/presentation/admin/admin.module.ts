import { AlterarSituacaoUsuarioService } from '../../application/auth/services/alterar-situacao-usuario.service';
import { AdminUsuariosController } from './admin-usuarios.controller';
import { ListarUsuariosService } from '../../application/auth/services/listar-usuarios.service';
import { Module } from '@nestjs/common';

import {
  ACCESS_TOKEN_VERIFIER,
  GEOCODING_PROVIDER,
  UNIT_OF_WORK,
} from '../../application/auth/auth.tokens';
import { AprovarCadastroService } from '../../application/auth/services/aprovar-cadastro.service';
import { BuscarDetalheCadastroService } from '../../application/auth/services/buscar-detalhe-cadastro.service';
import { ConsultarHistoricoCadastroService } from '../../application/auth/services/consultar-historico-cadastro.service';
import { ConfigurarLimiteDiarioService } from '../../application/auth/services/configurar-limite-diario.service';
import { LiberarEmpresaService } from '../../application/auth/services/liberar-empresa.service';
import { ListarCadastrosService } from '../../application/auth/services/listar-cadastros.service';
import { ListarEmpresasService } from '../../application/auth/services/listar-empresas.service';
import { NotificacoesCadastroService } from '../../application/auth/services/notificacoes-cadastro.service';
import { RejeitarCadastroService } from '../../application/auth/services/rejeitar-cadastro.service';
import { SolicitarCorrecaoCadastroService } from '../../application/auth/services/solicitar-correcao-cadastro.service';
import { SuspenderEmpresaService } from '../../application/auth/services/suspender-empresa.service';
import { loadEnv } from '../../config/env';
import { JwtAccessTokenVerifier } from '../../infrastructure/auth/jwt-access-token-verifier';
import { AuthGuard } from '../../infrastructure/auth/guards/auth.guard';
import { RolesGuard } from '../../infrastructure/auth/guards/roles.guard';
import { PrismaUnitOfWork } from '../../infrastructure/database/prisma/prisma-unit-of-work';
import { EmailModule } from '../../infrastructure/providers/email.module';
import { FetchHttpClient } from '../../infrastructure/providers/fetch-http.client';
import { GeocodificacaoNaoConfiguradaProvider } from '../../infrastructure/providers/geocodificacao-nao-configurada.provider';
import { GoogleGeocodingProvider } from '../../infrastructure/providers/google-geocoding.provider';
import { DocumentosProcessamentoModule } from '../documentos/documentos-processamento.module';
import { AdminCadastrosController } from './admin-cadastros.controller';
import { AdminDocumentosController } from './admin-documentos.controller';
import { AdminController } from './admin.controller';
import { NotificacoesCadastroJob } from './notificacoes-cadastro.job';

@Module({
  imports: [DocumentosProcessamentoModule, EmailModule],
  controllers: [
    AdminController,
    AdminCadastrosController,
    AdminDocumentosController,
    AdminUsuariosController,
  ],
  providers: [
    AuthGuard,
    RolesGuard,
    ListarCadastrosService,
    ListarUsuariosService,
    AlterarSituacaoUsuarioService,
    LiberarEmpresaService,
    SuspenderEmpresaService,
    ListarEmpresasService,
    ConfigurarLimiteDiarioService,
    BuscarDetalheCadastroService,
    ConsultarHistoricoCadastroService,
    AprovarCadastroService,
    SolicitarCorrecaoCadastroService,
    RejeitarCadastroService,
    NotificacoesCadastroService,
    NotificacoesCadastroJob,

    FetchHttpClient,

    // Sem GOOGLE_MAPS_API_KEY a API sobe; a localização só fica pendente.
    {
      provide: GEOCODING_PROVIDER,
      useFactory: (httpClient: FetchHttpClient) => {
        const { GOOGLE_MAPS_API_KEY } = loadEnv();

        return GOOGLE_MAPS_API_KEY
          ? new GoogleGeocodingProvider(httpClient, GOOGLE_MAPS_API_KEY)
          : new GeocodificacaoNaoConfiguradaProvider();
      },
      inject: [FetchHttpClient],
    },

    { provide: UNIT_OF_WORK, useExisting: PrismaUnitOfWork },

    { provide: ACCESS_TOKEN_VERIFIER, useClass: JwtAccessTokenVerifier },
  ],
})
export class AdminModule {}
