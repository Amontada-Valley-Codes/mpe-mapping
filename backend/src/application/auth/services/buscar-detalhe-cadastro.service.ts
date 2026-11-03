import { Inject, Injectable } from '@nestjs/common';

import { AuditAction, AuditResource } from '../../../domain/audit/audit-event';
import {
  gerarRelatorioConferencia,
  type ConferenciaRelatorioItem,
  type RelatorioConferencia,
} from '../../../domain/conferencia/relatorio-conferencia';
import type { DadosCnpj } from '../../../domain/empresas/dados-cnpj';
import type { ConferenciaEntity } from '../../../domain/entities/conferencia.entity';
import { TIPOS_DOCUMENTO_OBRIGATORIOS } from '../../../domain/empresas/documentos-obrigatorios';
import {
  montarHistoricoCorrecoes,
  type CorrecaoHistorico,
} from '../../../domain/empresas/historico-correcoes';
import type { ProcessamentoDocumentoEntity } from '../../../domain/entities/processamento-documento.entity';
import {
  ResultadoConferencia,
  type EstadoAcesso,
  type StatusCadastro,
  StatusDocumento,
  TipoDocumento,
} from '../../../domain/enums';
import type { UnitOfWork } from '../../../domain/repositories/unit-of-work';
import { UNIT_OF_WORK } from '../auth.tokens';
import { CadastroNaoEncontradoAdminError } from '../errors/cadastro-admin.errors';
import { AuditService } from './audit.service';

export type EnderecoDeclarado = {
  cep: string | null;
  logradouro: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  municipio: string | null;
  uf: string | null;
};

export type ProcessamentoDocumentoDetalhe = {
  tentativas: number;
  concluidoEm: Date | null;
  /** Só o código curto da falha; nunca texto do documento. */
  erroCodigo: string | null;
};

export type VersaoDocumentoDetalhe = {
  documentoId: string;
  versao: number;
  atual: boolean;
  status: StatusDocumento;
  enviadoEm: Date;
};

/** Um dos quatro documentos exigidos. Nunca carrega storageKey nem hash. */
export type DocumentoAnalise = {
  tipo: TipoDocumento;
  presente: boolean;
  documentoId: string | null;
  status: StatusDocumento | null;
  versao: number | null;
  enviadoEm: Date | null;
  nomeOriginal: string | null;
  mimeType: string | null;
  tamanhoBytes: number | null;
  processamento: ProcessamentoDocumentoDetalhe | null;
  /** Todas as versões enviadas, da mais nova para a mais antiga. */
  versoes: VersaoDocumentoDetalhe[];
};

export type DetalheCadastro = {
  cabecalho: {
    empresaId: string;
    cnpj: string;
    razaoSocial: string | null;
    nomeFantasia: string | null;
    statusCadastro: StatusCadastro;
    estadoAcesso: EstadoAcesso;
    solicitadoEm: Date;
    atualizadoEm: Date;
    responsavel: { nome: string; email: string } | null;
  };
  dadosDeclarados: {
    razaoSocial: string | null;
    nomeFantasia: string | null;
    situacaoCadastral: string | null;
    endereco: EnderecoDeclarado;
  };
  dadosOpenCnpj: {
    provedor: string;
    sucesso: boolean;
    erroCodigo: string | null;
    consultadoEm: Date | null;
    dados: DadosCnpj | null;
  } | null;
  conferencia: RelatorioConferencia;
  documentos: DocumentoAnalise[];
  historicoCorrecoes: CorrecaoHistorico[];
};

export type BuscarDetalheCadastroInput = {
  empresaId: string;
  adminId: string;
  requestId: string;
};

const MOTIVO_PADRAO: Record<ResultadoConferencia, string> = {
  [ResultadoConferencia.COMPATIVEL]: 'Os valores das duas fontes são compatíveis.',
  [ResultadoConferencia.DIVERGENTE]: 'Os valores das duas fontes são diferentes.',
  [ResultadoConferencia.NAO_ENCONTRADO]:
    'O valor não foi encontrado em uma das fontes.',
  [ResultadoConferencia.ILEGIVEL]: 'O documento está ilegível para este campo.',
  [ResultadoConferencia.PRECISA_REVISAO]:
    'Há diferença que precisa de revisão manual.',
};

/** Usa o motivo gravado pela conferência; sem ele, uma explicação fiel ao resultado. */
function motivoDaConferencia(conferencia: ConferenciaEntity): string {
  const detalhes = conferencia.detalhes;

  if (typeof detalhes === 'object' && detalhes !== null) {
    const motivo = (detalhes as Record<string, unknown>).motivo;

    if (typeof motivo === 'string' && motivo.trim()) {
      return motivo.trim();
    }
  }

  return MOTIVO_PADRAO[conferencia.resultado];
}

@Injectable()
export class BuscarDetalheCadastroService {
  constructor(@Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork) {}

  async executar(input: BuscarDetalheCadastroInput): Promise<DetalheCadastro> {
    return this.unitOfWork.executar(async (repos) => {
      const empresa = await repos.empresas.buscarPorId(input.empresaId);

      if (!empresa) {
        throw new CadastroNaoEncontradoAdminError();
      }

      const [
        usuario,
        todosDocumentos,
        consultaCnpj,
        conferencias,
        decisoes,
      ] = await Promise.all([
        repos.usuarios.buscarPorId(empresa.usuarioId),
        repos.documentos.listarPorEmpresa(empresa.id),
        repos.consultasCnpj.buscarUltimaPorEmpresa(empresa.id),
        repos.conferencias.listarPorEmpresa(empresa.id),
        repos.decisoes.listarPorEmpresa(empresa.id),
      ]);

      const atuais = todosDocumentos.filter((documento) => documento.atual);

      const processamentos = new Map<string, ProcessamentoDocumentoEntity>();

      for (const documento of atuais) {
        const processamento = await repos.processamentos.buscarPorDocumentoId(
          documento.id,
        );

        if (processamento) {
          processamentos.set(documento.id, processamento);
        }
      }

      const documentos: DocumentoAnalise[] = TIPOS_DOCUMENTO_OBRIGATORIOS.map(
        (tipo) => {
          const atual = atuais.find((documento) => documento.tipo === tipo);

          if (!atual) {
            return {
              tipo,
              presente: false,
              documentoId: null,
              status: null,
              versao: null,
              enviadoEm: null,
              nomeOriginal: null,
              mimeType: null,
              tamanhoBytes: null,
              processamento: null,
              versoes: [],
            };
          }

          const processamento = processamentos.get(atual.id);

          return {
            tipo,
            presente: true,
            documentoId: atual.id,
            status: atual.status,
            versao: atual.versao,
            enviadoEm: atual.criadoEm,
            nomeOriginal: atual.nomeOriginal,
            mimeType: atual.mimeType,
            tamanhoBytes: atual.tamanhoBytes,
            processamento: processamento
              ? {
                  tentativas: processamento.tentativas,
                  concluidoEm: processamento.concluidoEm,
                  erroCodigo: processamento.erroCodigo,
                }
              : null,
            versoes: todosDocumentos
              .filter((documento) => documento.tipo === tipo)
              .sort((a, b) => b.versao - a.versao)
              .map((documento) => ({
                documentoId: documento.id,
                versao: documento.versao,
                atual: documento.atual,
                status: documento.status,
                enviadoEm: documento.criadoEm,
              })),
          };
        },
      );

      // Só vale o que foi conferido contra a versão atual dos documentos.
      const idsAtuais = new Set(atuais.map((documento) => documento.id));

      const campos: ConferenciaRelatorioItem[] = conferencias
        .filter(
          (conferencia) =>
            conferencia.documentoId === null ||
            idsAtuais.has(conferencia.documentoId),
        )
        .map((conferencia) => ({
          campo: conferencia.campo,
          fonteReferencia: conferencia.fonteReferencia,
          fonteDocumento: conferencia.fonteDocumento,
          valorReferencia: conferencia.valorReferencia ?? undefined,
          valorExtraido: conferencia.valorExtraido ?? undefined,
          resultado: conferencia.resultado,
          confianca: conferencia.confianca ?? undefined,
          motivo: motivoDaConferencia(conferencia),
        }));

      await new AuditService(repos.auditorias).registrar({
        autorId: input.adminId,
        acao: AuditAction.CADASTRO_ANALISE_ACESSADA,
        recurso: AuditResource.EMPRESA,
        recursoId: empresa.id,
        requestId: input.requestId,
        metadados: { statusCadastro: empresa.statusCadastro },
      });

      return {
        cabecalho: {
          empresaId: empresa.id,
          cnpj: empresa.cnpj,
          razaoSocial: empresa.razaoSocial,
          nomeFantasia: empresa.nomeFantasia,
          statusCadastro: empresa.statusCadastro,
          estadoAcesso: empresa.estadoAcesso,
          solicitadoEm: empresa.criadoEm,
          atualizadoEm: empresa.atualizadoEm,
          responsavel: usuario
            ? { nome: usuario.nome, email: usuario.email }
            : null,
        },
        dadosDeclarados: {
          razaoSocial: empresa.razaoSocial,
          nomeFantasia: empresa.nomeFantasia,
          situacaoCadastral: empresa.situacaoCadastral,
          endereco: {
            cep: empresa.cep,
            logradouro: empresa.logradouro,
            numero: empresa.numero,
            complemento: empresa.complemento,
            bairro: empresa.bairro,
            municipio: empresa.municipio,
            uf: empresa.uf,
          },
        },
        // O hash da resposta externa é interno e fica de fora.
        dadosOpenCnpj: consultaCnpj
          ? {
              provedor: consultaCnpj.provedor,
              sucesso: consultaCnpj.sucesso,
              erroCodigo: consultaCnpj.erroCodigo ?? null,
              consultadoEm: consultaCnpj.consultadoEm ?? null,
              dados: consultaCnpj.dadosNormalizados
                ? (consultaCnpj.dadosNormalizados as DadosCnpj)
                : null,
            }
          : null,
        conferencia: gerarRelatorioConferencia(empresa.id, campos),
        documentos,
        historicoCorrecoes: montarHistoricoCorrecoes(decisoes, todosDocumentos),
      };
    });
  }
}
