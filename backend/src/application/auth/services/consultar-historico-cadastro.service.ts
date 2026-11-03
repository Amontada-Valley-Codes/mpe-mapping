import { Inject, Injectable } from '@nestjs/common';

import { AuditResource } from '../../../domain/audit/audit-event';
import type { AuditoriaEntity } from '../../../domain/entities/auditoria.entity';
import { StatusCadastro, type TipoDocumento } from '../../../domain/enums';
import type { UnitOfWork } from '../../../domain/repositories/unit-of-work';
import { UNIT_OF_WORK } from '../auth.tokens';
import { CadastroNaoEncontradoAdminError } from '../errors/cadastro-admin.errors';

export type EventoHistoricoCadastro = {
  id: string;
  acao: string;
  ocorridoEm: Date;
  requestId: string;
  /** Nulo quando o próprio sistema executou a ação (ex.: worker). */
  responsavel: { id: string; nome: string } | null;
  /** Presente nas visualizações de documento. */
  documento: { id: string; tipo: TipoDocumento; versao: number } | null;
  motivo: string | null;
  statusAnterior: StatusCadastro | null;
  statusNovo: StatusCadastro | null;
};

export type PaginaHistoricoCadastro = {
  itens: EventoHistoricoCadastro[];
  pagina: number;
  limite: number;
  total: number;
  totalPaginas: number;
};

const STATUS_VALIDOS: ReadonlySet<string> = new Set(
  Object.values(StatusCadastro),
);

function lerStatus(dados: unknown): StatusCadastro | null {
  if (typeof dados !== 'object' || dados === null) {
    return null;
  }

  const valor = (dados as Record<string, unknown>).statusCadastro;

  return typeof valor === 'string' && STATUS_VALIDOS.has(valor)
    ? (valor as StatusCadastro)
    : null;
}

/**
 * Linha do tempo administrativa de um cadastro: análises abertas, documentos
 * visualizados e decisões, com quem fez e quando. Só leitura.
 */
@Injectable()
export class ConsultarHistoricoCadastroService {
  constructor(@Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork) {}

  async executar(input: {
    empresaId: string;
    pagina: number;
    limite: number;
  }): Promise<PaginaHistoricoCadastro> {
    return this.unitOfWork.executar(async (repos) => {
      const empresa = await repos.empresas.buscarPorId(input.empresaId);

      if (!empresa) {
        throw new CadastroNaoEncontradoAdminError();
      }

      // Todas as versões: ver uma versão antiga também faz parte do histórico.
      const documentos = await repos.documentos.listarPorEmpresa(empresa.id);

      const pagina = await repos.auditorias.listar({
        pagina: input.pagina,
        limite: input.limite,
        alvos: [
          { entidade: AuditResource.EMPRESA, entidadeIds: [empresa.id] },
          {
            entidade: AuditResource.DOCUMENTO,
            entidadeIds: documentos.map((documento) => documento.id),
          },
        ],
      });

      const nomes = new Map<string, string | null>();

      for (const evento of pagina.itens) {
        if (evento.autorId && !nomes.has(evento.autorId)) {
          const usuario = await repos.usuarios.buscarPorId(evento.autorId);
          nomes.set(evento.autorId, usuario?.nome ?? null);
        }
      }

      const converter = (evento: AuditoriaEntity): EventoHistoricoCadastro => {
        const documento =
          evento.entidade === AuditResource.DOCUMENTO
            ? documentos.find((item) => item.id === evento.entidadeId)
            : undefined;

        return {
          id: evento.id,
          acao: evento.acao,
          ocorridoEm: evento.criadoEm,
          requestId: evento.requestId,
          responsavel: evento.autorId
            ? { id: evento.autorId, nome: nomes.get(evento.autorId) ?? '' }
            : null,
          documento: documento
            ? {
                id: documento.id,
                tipo: documento.tipo,
                versao: documento.versao,
              }
            : null,
          motivo: evento.motivo,
          statusAnterior: lerStatus(evento.dadosAntes),
          statusNovo: lerStatus(evento.dadosDepois),
        };
      };

      return { ...pagina, itens: pagina.itens.map(converter) };
    });
  }
}
