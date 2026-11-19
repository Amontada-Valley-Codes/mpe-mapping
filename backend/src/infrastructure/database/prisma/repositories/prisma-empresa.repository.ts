import { Inject, Injectable } from "@nestjs/common";

import { StatusCadastro as PrismaStatusCadastro } from "../../../../generated/prisma/client";

import { EstadoAcesso, StatusCadastro } from "../../../../domain/enums";
import type { EmpresaEntity } from "../../../../domain/entities/empresa.entity";

import {
  type CriarEmpresaInput,
  type EmpresaRepository,
  type ListarCadastrosInput,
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

  async listarCadastros(
    input: ListarCadastrosInput,
  ) {
    const pagina = Math.max(input.pagina, 1);
    const limite = Math.min(Math.max(input.limite, 1), 100);

    const busca = input.busca?.trim();

    const where = {
      statusCadastro: Array.isArray(input.status)
        ? { in: input.status }
        : input.status,
      ...(busca
        ? {
          OR: [
            {
              cnpj: {
                contains: busca,
              },
            },
            {
              razaoSocial: {
                contains: busca,
                mode: 'insensitive' as const,
              },
            },
            {
              nomeFantasia: {
                contains: busca,
                mode: 'insensitive' as const,
              },
            },
          ],
        }
        : {}),
    };

    // Dentro da UnitOfWork o client já é o de uma transação (sem $transaction).
    const [empresas, total] = await Promise.all([
      this.prisma.empresa.findMany({
        where,
        orderBy: {
          criadoEm: 'desc',
        },
        skip: (pagina - 1) * limite,
        take: limite,
      }),
      this.prisma.empresa.count({
        where,
      }),
    ]);

    return {
      itens: empresas.map((empresa) =>
        EmpresaPrismaMapper.paraDominio(empresa),
      ),
      pagina,
      limite,
      total,
      totalPaginas: Math.ceil(total / limite),
    };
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

  async transicionarStatus(input: {
    id: string;
    de: readonly StatusCadastro[];
    para: StatusCadastro;
  }): Promise<boolean> {
    return executarComTratamentoPrisma(async () => {
      const resultado = await this.prisma.empresa.updateMany({
        where: {
          id: input.id,
          statusCadastro: { in: [...input.de] },
        },
        data: { statusCadastro: input.para as PrismaStatusCadastro },
      });

      return resultado.count === 1;
    });
  }

  async atualizarLocalizacao(
    id: string,
    latitude: number,
    longitude: number,
  ): Promise<EmpresaEntity> {
    return executarComTratamentoPrisma(async () => {
      const empresa = await this.prisma.empresa.update({
        where: { id },
        data: {
          latitude,
          longitude,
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