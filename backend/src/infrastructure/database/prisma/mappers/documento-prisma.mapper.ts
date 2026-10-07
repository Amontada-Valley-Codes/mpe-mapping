import type { Documento as PrismaDocumento } from "../../../../generated/prisma/client";

import {
  StatusDocumento,
  TipoDocumento,
} from "../../../../domain/enums";

import type { DocumentoEntity } from "../../../../domain/entities/documento.entity";

export class DocumentoPrismaMapper {
  static paraDominio(
    documento: PrismaDocumento,
  ): DocumentoEntity {
    return {
      id: documento.id,
      empresaId: documento.empresaId,

      tipo: documento.tipo as TipoDocumento,
      versao: documento.versao,
      atual: documento.atual,

      storageKey: documento.storageKey,
      nomeOriginal: documento.nomeOriginal,
      mimeType: documento.mimeType,
      tamanhoBytes: documento.tamanhoBytes,
      sha256: documento.sha256,

      status: documento.status as StatusDocumento,

      criadoEm: documento.criadoEm,
      atualizadoEm: documento.atualizadoEm,
      substituidoEm: documento.substituidoEm,
    };
  }
}