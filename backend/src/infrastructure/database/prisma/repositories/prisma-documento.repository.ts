import { Inject, Injectable } from "@nestjs/common";

import {
  StatusDocumento as PrismaStatusDocumento,
  TipoDocumento as PrismaTipoDocumento,
} from "../../../../generated/prisma/client";

import {
  StatusDocumento,
  TipoDocumento,
} from "../../../../domain/enums";

import type { DocumentoEntity } from "../../../../domain/entities/documento.entity";

import {
  type CriarDocumentoInput,
  type DocumentoRepository,
} from "../../../../domain/repositories/documento.repository";

import { PrismaService } from "../prisma.service";
import type { PrismaDatabaseClient } from "../prisma-database-client";
import { executarComTratamentoPrisma } from "../prisma-error-translator";

import { DocumentoPrismaMapper } from "../mappers/documento-prisma.mapper";

@Injectable()
export class PrismaDocumentoRepository implements DocumentoRepository {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaDatabaseClient,
  ) {}

  async buscarPorId(
    id: string,
  ): Promise<DocumentoEntity | null> {
    const documento = await this.prisma.documento.findUnique({
      where: {
        id,
      },
    });

    return documento
      ? DocumentoPrismaMapper.paraDominio(documento)
      : null;
  }

  async buscarAtualPorTipo(
    empresaId: string,
    tipo: TipoDocumento,
  ): Promise<DocumentoEntity | null> {
    const documento = await this.prisma.documento.findFirst({
      where: {
        empresaId,
        tipo: tipo as PrismaTipoDocumento,
        atual: true,
      },
    });

    return documento
      ? DocumentoPrismaMapper.paraDominio(documento)
      : null;
  }

  async listarPorEmpresa(
    empresaId: string,
  ): Promise<DocumentoEntity[]> {
    const documentos = await this.prisma.documento.findMany({
      where: {
        empresaId,
      },

      orderBy: [
        {
          tipo: "asc",
        },
        {
          versao: "desc",
        },
      ],
    });

    return documentos.map(
      DocumentoPrismaMapper.paraDominio,
    );
  }

  async criar(
    input: CriarDocumentoInput,
  ): Promise<DocumentoEntity> {
    return executarComTratamentoPrisma(async () => {
      const documento = await this.prisma.documento.create({
        data: {
          empresaId: input.empresaId,

          tipo: input.tipo as PrismaTipoDocumento,

          storageKey: input.storageKey,
          nomeOriginal: input.nomeOriginal,
          mimeType: input.mimeType,
          tamanhoBytes: input.tamanhoBytes,
          sha256: input.sha256,

          versao: input.versao ?? 1,
          atual: input.atual ?? true,
        },
      });

      return DocumentoPrismaMapper.paraDominio(documento);
    });
  }

  async atualizarStatus(
    id: string,
    status: StatusDocumento,
  ): Promise<DocumentoEntity> {
    return executarComTratamentoPrisma(async () => {
      const documento = await this.prisma.documento.update({
        where: {
          id,
        },

        data: {
          status: status as PrismaStatusDocumento,
        },
      });

      return DocumentoPrismaMapper.paraDominio(documento);
    });
  }

  async marcarComoNaoAtual(
    id: string,
  ): Promise<void> {
    return executarComTratamentoPrisma(async () => {
      await this.prisma.documento.update({
        where: {
          id,
        },

        data: {
          atual: false,
          substituidoEm: new Date(),
        },
      });
    });
  }
}