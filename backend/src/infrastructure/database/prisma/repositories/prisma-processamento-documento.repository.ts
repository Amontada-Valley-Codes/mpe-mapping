import { Inject, Injectable } from '@nestjs/common';

import type { ProcessamentoDocumento as PrismaProcessamento } from '../../../../generated/prisma/client';

import type {
  OrigemTextoPagina,
  PaginaProcessadaEntity,
  ProcessamentoDocumentoEntity,
  TipoFalhaProcessamento,
} from '../../../../domain/entities/processamento-documento.entity';
import type {
  CriarProcessamentoInput,
  FiltroFalhasProcessamento,
  ProcessamentoDocumentoRepository,
  SalvarResultadoProcessamentoInput,
} from '../../../../domain/repositories/processamento-documento.repository';

import { PrismaService } from '../prisma.service';
import type { PrismaDatabaseClient } from '../prisma-database-client';
import { executarComTratamentoPrisma } from '../prisma-error-translator';

function paraDominio(
  registro: PrismaProcessamento,
): ProcessamentoDocumentoEntity {
  return {
    id: registro.id,
    documentoId: registro.documentoId,
    versao: registro.versao,
    jobId: registro.jobId,
    tentativas: registro.tentativas,
    enfileiradoEm: registro.enfileiradoEm,
    iniciadoEm: registro.iniciadoEm,
    concluidoEm: registro.concluidoEm,
    tipoFalha: registro.tipoFalha as TipoFalhaProcessamento | null,
    erroCodigo: registro.erroCodigo,
    criadoEm: registro.criadoEm,
    atualizadoEm: registro.atualizadoEm,
  };
}

@Injectable()
export class PrismaProcessamentoDocumentoRepository
  implements ProcessamentoDocumentoRepository
{
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaDatabaseClient,
  ) {}

  async criar(
    input: CriarProcessamentoInput,
  ): Promise<ProcessamentoDocumentoEntity> {
    return executarComTratamentoPrisma(async () => {
      // upsert vazio no update: repetir não altera o processamento existente.
      const registro = await this.prisma.processamentoDocumento.upsert({
        where: { documentoId: input.documentoId },
        create: {
          documentoId: input.documentoId,
          versao: input.versao,
          jobId: input.jobId,
        },
        update: {},
      });

      return paraDominio(registro);
    });
  }

  async buscarPorDocumentoId(
    documentoId: string,
  ): Promise<ProcessamentoDocumentoEntity | null> {
    const registro = await this.prisma.processamentoDocumento.findUnique({
      where: { documentoId },
    });

    return registro ? paraDominio(registro) : null;
  }

  async marcarEnfileirado(documentoId: string, quando: Date): Promise<void> {
    await this.prisma.processamentoDocumento.updateMany({
      where: { documentoId, enfileiradoEm: null },
      data: { enfileiradoEm: quando },
    });
  }

  async registrarTentativa(
    documentoId: string,
    tentativa: number,
    quando: Date,
  ): Promise<void> {
    await this.prisma.processamentoDocumento.updateMany({
      where: { documentoId },
      data: { tentativas: tentativa },
    });

    await this.prisma.processamentoDocumento.updateMany({
      where: { documentoId, iniciadoEm: null },
      data: { iniciadoEm: quando },
    });
  }

  async registrarFalha(
    documentoId: string,
    falha: { tipo: TipoFalhaProcessamento; codigo: string },
  ): Promise<void> {
    await this.prisma.processamentoDocumento.updateMany({
      where: { documentoId },
      data: { tipoFalha: falha.tipo, erroCodigo: falha.codigo },
    });
  }

  async concluir(documentoId: string, quando: Date): Promise<void> {
    await this.prisma.processamentoDocumento.updateMany({
      where: { documentoId },
      data: { concluidoEm: quando, tipoFalha: null, erroCodigo: null },
    });
  }

  async salvarResultado(
    input: SalvarResultadoProcessamentoInput,
  ): Promise<void> {
    return executarComTratamentoPrisma(async () => {
      const processamento =
        await this.prisma.processamentoDocumento.findUniqueOrThrow({
          where: { documentoId: input.documentoId },
        });

      await this.prisma.analiseDocumento.upsert({
        where: { documentoId: input.documentoId },
        create: {
          documentoId: input.documentoId,
          provedor: input.provedor,
          camposExtraidos: input.camposExtraidos as object,
          confiancaGeral: input.confiancaGeral,
          confiancaPorPagina: input.confiancaPorPagina,
          processadoEm: input.processadoEm,
        },
        update: {
          provedor: input.provedor,
          camposExtraidos: input.camposExtraidos as object,
          confiancaGeral: input.confiancaGeral,
          confiancaPorPagina: input.confiancaPorPagina,
          erroCodigo: null,
          processadoEm: input.processadoEm,
        },
      });

      await this.prisma.paginaProcessamentoDocumento.deleteMany({
        where: { processamentoId: processamento.id },
      });

      await this.prisma.paginaProcessamentoDocumento.createMany({
        data: input.paginas.map((pagina) => ({
          processamentoId: processamento.id,
          numeroPagina: pagina.numeroPagina,
          origem: pagina.origem,
          texto: pagina.texto,
          confianca: pagina.confianca,
        })),
      });
    });
  }

  async listarPaginas(documentoId: string): Promise<PaginaProcessadaEntity[]> {
    const paginas = await this.prisma.paginaProcessamentoDocumento.findMany({
      where: { processamento: { documentoId } },
      orderBy: { numeroPagina: 'asc' },
    });

    return paginas.map((pagina) => ({
      numeroPagina: pagina.numeroPagina,
      origem: pagina.origem as OrigemTextoPagina,
      texto: pagina.texto,
      confianca: pagina.confianca,
    }));
  }

  async listarComFalha(
    filtro: FiltroFalhasProcessamento,
  ): Promise<ProcessamentoDocumentoEntity[]> {
    const registros = await this.prisma.processamentoDocumento.findMany({
      where: {
        tipoFalha: { not: null },
        ...(filtro.apenasEncerrados ? { concluidoEm: { not: null } } : {}),
      },
      orderBy: { atualizadoEm: 'desc' },
      take: filtro.limite,
    });

    return registros.map(paraDominio);
  }

  async listarPendentesDeEnfileiramento(
    criadosAntesDe: Date,
    limite: number,
  ): Promise<ProcessamentoDocumentoEntity[]> {
    const registros = await this.prisma.processamentoDocumento.findMany({
      where: {
        enfileiradoEm: null,
        criadoEm: { lt: criadosAntesDe },
      },
      orderBy: { criadoEm: 'asc' },
      take: limite,
    });

    return registros.map(paraDominio);
  }
}
