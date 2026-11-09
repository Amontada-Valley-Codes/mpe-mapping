import { Injectable } from '@nestjs/common';
import { PrismaConsentimentoRepository } from './repositories/prisma-consentimento.repository';

import type {
  RepositoriosTransacionais,
  UnitOfWork,
} from '../../../domain/repositories/unit-of-work';
import { PrismaConsultaCnpjRepository } from './repositories/prisma-consulta-cnpj.repository';
import { PrismaService } from './prisma.service';
import { executarComTratamentoPrisma } from './prisma-error-translator';
import { PrismaAuditoriaRepository } from './repositories/prisma-auditoria.repository';
import { PrismaDocumentoRepository } from './repositories/prisma-documento.repository';
import { PrismaEmpresaRepository } from './repositories/prisma-empresa.repository';
import { PrismaSessaoRepository } from './repositories/prisma-sessao.repository';
import { PrismaUsuarioRepository } from './repositories/prisma-usuario.repository';
import { PrismaTokenConfirmacaoEmailRepository } from './repositories/prisma-token-confirmacao-email.repository';
import { PrismaProcessamentoDocumentoRepository } from './repositories/prisma-processamento-documento.repository';
import { PrismaConferenciaRepository } from './repositories/prisma-conferencia.repository';
import { PrismaDecisaoCadastroRepository } from './repositories/prisma-decisao-cadastro.repository';
import { PrismaNotificacaoCadastroRepository } from './repositories/prisma-notificacao-cadastro.repository';

@Injectable()
export class PrismaUnitOfWork implements UnitOfWork {
  constructor(private readonly prisma: PrismaService) { }

  async executar<T>(
    operacao: (repositorios: RepositoriosTransacionais) => Promise<T>,
  ): Promise<T> {
    return executarComTratamentoPrisma(async () => {
      return this.prisma.$transaction(async (transaction) => {
        const repositorios: RepositoriosTransacionais = {
          usuarios: new PrismaUsuarioRepository(transaction),

          empresas: new PrismaEmpresaRepository(transaction),

          documentos: new PrismaDocumentoRepository(transaction),

          auditorias: new PrismaAuditoriaRepository(transaction),

          sessoes: new PrismaSessaoRepository(transaction),

          consultasCnpj: new PrismaConsultaCnpjRepository(transaction),

          consentimentos: new PrismaConsentimentoRepository(transaction),

          tokensConfirmacaoEmail: new PrismaTokenConfirmacaoEmailRepository(transaction),

          processamentos: new PrismaProcessamentoDocumentoRepository(transaction),

          conferencias: new PrismaConferenciaRepository(transaction),

          decisoes: new PrismaDecisaoCadastroRepository(transaction),

          notificacoesCadastro: new PrismaNotificacaoCadastroRepository(transaction),
        };

        return operacao(repositorios);
      });
    });
  }
}
