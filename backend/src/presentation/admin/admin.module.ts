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