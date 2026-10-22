import type { Empresa as PrismaEmpresa } from "../../../../generated/prisma/client";

import { EstadoAcesso, StatusCadastro } from "../../../../domain/enums";
import type { EmpresaEntity } from "../../../../domain/entities/empresa.entity";

export class EmpresaPrismaMapper {
  static paraDominio(
    empresa: PrismaEmpresa,
  ): EmpresaEntity {
    return {
      id: empresa.id,
      usuarioId: empresa.usuarioId,

      cnpj: empresa.cnpj,

      razaoSocial: empresa.razaoSocial,
      nomeFantasia: empresa.nomeFantasia,
      situacaoCadastral: empresa.situacaoCadastral,

      cnaeSelecionado: empresa.cnaeSelecionado,

      statusCadastro:
        empresa.statusCadastro as StatusCadastro,

      estadoAcesso:
        empresa.estadoAcesso as EstadoAcesso,

      limiteDiario: empresa.limiteDiario,

      cep: empresa.cep,
      logradouro: empresa.logradouro,
      numero: empresa.numero,
      complemento: empresa.complemento,
      bairro: empresa.bairro,
      municipio: empresa.municipio,
      codigoMunicipio: empresa.codigoMunicipio,
      uf: empresa.uf,

      latitude:
        empresa.latitude?.toNumber() ?? null,

      longitude:
        empresa.longitude?.toNumber() ?? null,

      criadoEm: empresa.criadoEm,
      atualizadoEm: empresa.atualizadoEm,
      inativadoEm: empresa.inativadoEm,
    };
  }
}