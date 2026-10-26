import { Inject, Injectable } from "@nestjs/common";

import { StatusCadastro as PrismaStatusCadastro } from "../../../../generated/prisma/client";

import { EstadoAcesso, StatusCadastro } from "../../../../domain/enums";
import type { EmpresaEntity } from "../../../../domain/entities/empresa.entity";

import {
  type CriarEmpresaInput,
  type EmpresaRepository,
} from "../../../../domain/repositories/empresa.repository";

import { PrismaService } from "../prisma.service";
import type { PrismaDatabaseClient } from "../prisma-database-client";
import { executarComTratamentoPrisma } from "../prisma-error-translator";

import { EmpresaPrismaMapper } from "../mappers/empresa-prisma.mapper";

@Injectable()
export class PrismaEmpresaRepository implements EmpresaRepository {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaDatabaseClient,
  ) { }

  async buscarPorId(
    id: string,
  ): Promise<EmpresaEntity | null> {
    const empresa = await this.prisma.empresa.findUnique({
      where: {
        id,
      },
    });

    return empresa
      ? EmpresaPrismaMapper.paraDominio(empresa)
      : null;
  }

  async buscarPorCnpj(
    cnpj: string,
  ): Promise<EmpresaEntity | null> {
    const empresa = await this.prisma.empresa.findUnique({
      where: {
        cnpj,
      },
    });

    return empresa
      ? EmpresaPrismaMapper.paraDominio(empresa)
      : null;
  }

  async buscarPorUsuarioId(
    usuarioId: string,
  ): Promise<EmpresaEntity | null> {
    const empresa = await this.prisma.empresa.findUnique({
      where: {
        usuarioId,
      },
    });

    return empresa
      ? EmpresaPrismaMapper.paraDominio(empresa)
      : null;
  }

  async listar(
    estadoAcesso?: EstadoAcesso,
  ): Promise<EmpresaEntity[]> {
    const empresas = await this.prisma.empresa.findMany({
      where: estadoAcesso
        ? {
          estadoAcesso,
        }
        : undefined,
    });

    return empresas.map((empresa) =>
      EmpresaPrismaMapper.paraDominio(empresa),
    );
  }

  async criar(
    input: CriarEmpresaInput,
  ): Promise<EmpresaEntity> {
    return executarComTratamentoPrisma(async () => {
      const empresa = await this.prisma.empresa.create({
        data: {
          usuarioId: input.usuarioId,

          cnpj: input.cnpj,

          // Quando não informado, vale o padrão definido no schema.
          statusCadastro: input.statusCadastro as
            | PrismaStatusCadastro
            | undefined,

          razaoSocial: input.razaoSocial,
          nomeFantasia: input.nomeFantasia ?? null,
          situacaoCadastral:
            input.situacaoCadastral ?? null,

          cep: input.cep ?? null,
          logradouro: input.logradouro ?? null,
          numero: input.numero ?? null,
          complemento: input.complemento ?? null,
          bairro: input.bairro ?? null,
          municipio: input.municipio ?? null,
          codigoMunicipio:
            input.codigoMunicipio ?? null,
          uf: input.uf ?? null,

          latitude: input.latitude ?? null,
          longitude: input.longitude ?? null,
        },
      });

      return EmpresaPrismaMapper.paraDominio(empresa);
    });
  }

  async atualizarStatus(
    id: string,
    status: StatusCadastro,
  ): Promise<EmpresaEntity> {
    return executarComTratamentoPrisma(async () => {
      const empresa = await this.prisma.empresa.update({
        where: {
          id,
        },

        data: {
          statusCadastro:
            status as PrismaStatusCadastro,
        },
      });

      return EmpresaPrismaMapper.paraDominio(empresa);
    });
  }

  async atualizarEstadoAcesso(
    id: string,
    estadoAcesso: EstadoAcesso,
  ): Promise<EmpresaEntity> {
    return executarComTratamentoPrisma(async () => {
      const empresa = await this.prisma.empresa.update({
        where: { id },
        data: {
          estadoAcesso,
        },
      });

      return EmpresaPrismaMapper.paraDominio(empresa);
    });
  }

  async atualizarLimiteDiario(
    id: string,
    limiteDiario: number,
  ): Promise<EmpresaEntity> {
    const empresa = await this.prisma.empresa.update({
      where: { id },
      data: { limiteDiario },
    });

    return EmpresaPrismaMapper.paraDominio(empresa);
  }
}