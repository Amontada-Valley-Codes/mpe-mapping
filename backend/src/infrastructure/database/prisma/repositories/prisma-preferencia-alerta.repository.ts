import { Inject, Injectable } from '@nestjs/common';

import type { PreferenciaAlertaEntity } from '../../../../domain/entities/alerta.entity';
import {
  EstadoAcesso,
  StatusCadastro,
  StatusUsuario,
} from '../../../../domain/enums';
import type {
  DestinatarioAlerta,
  PreferenciaAlertaRepository,
  SalvarPreferenciaAlertaInput,
} from '../../../../domain/repositories/preferencia-alerta.repository';

import { AlertaPrismaMapper } from '../mappers/alerta-prisma.mapper';
import { PrismaService } from '../prisma.service';
import type { PrismaDatabaseClient } from '../prisma-database-client';
import { executarComTratamentoPrisma } from '../prisma-error-translator';

@Injectable()
export class PrismaPreferenciaAlertaRepository implements PreferenciaAlertaRepository {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaDatabaseClient,
  ) {}

  async buscarPorEmpresa(
    empresaId: string,
  ): Promise<PreferenciaAlertaEntity | null> {
    const preferencia = await this.prisma.preferenciaAlerta.findUnique({
      where: { empresaId },
    });

    return preferencia
      ? AlertaPrismaMapper.preferenciaParaDominio(preferencia)
      : null;
  }

  async salvar(
    input: SalvarPreferenciaAlertaInput,
  ): Promise<PreferenciaAlertaEntity> {
    return executarComTratamentoPrisma(async () => {
      const preferencia = await this.prisma.preferenciaAlerta.upsert({
        where: { empresaId: input.empresaId },
        create: {
          empresaId: input.empresaId,
          ativo: input.ativo,
          frequencia: input.frequencia,
        },
        update: {
          ativo: input.ativo,
          frequencia: input.frequencia,
        },
      });

      return AlertaPrismaMapper.preferenciaParaDominio(preferencia);
    });
  }

  async listarDestinatarios(): Promise<DestinatarioAlerta[]> {
    const preferencias = await this.prisma.preferenciaAlerta.findMany({
      where: {
        ativo: true,
        empresa: {
          statusCadastro: StatusCadastro.APROVADO,
          estadoAcesso: EstadoAcesso.LIBERADO,
          inativadoEm: null,
          usuario: {
            status: StatusUsuario.ATIVO,
            inativadoEm: null,
            // Alerta é recurso do plano Empresa: quem cancelou para de receber.
            assinaturas: { some: { planoCodigo: 'EMPRESA', status: 'ATIVA' } },
          },
        },
      },
      select: {
        empresaId: true,
        frequencia: true,
        ultimoResumoEm: true,
        empresa: {
          select: {
            codigoMunicipio: true,
            usuario: { select: { nome: true, email: true } },
          },
        },
      },
      orderBy: { criadoEm: 'asc' },
    });

    return preferencias.map((preferencia) => ({
      empresaId: preferencia.empresaId,
      nome: preferencia.empresa.usuario.nome,
      email: preferencia.empresa.usuario.email,
      codigoMunicipio: preferencia.empresa.codigoMunicipio,
      frequencia: preferencia.frequencia,
      ultimoResumoEm: preferencia.ultimoResumoEm,
    }));
  }

  async registrarResumoEm(empresaId: string, em: Date): Promise<void> {
    await executarComTratamentoPrisma(async () => {
      await this.prisma.preferenciaAlerta.update({
        where: { empresaId },
        data: { ultimoResumoEm: em },
      });
    });
  }
}
