import { Inject, Injectable } from '@nestjs/common';

import { StatusEnvioAlerta } from '../../../../domain/enums';
import {
  ERRO_ENVIO_ALERTA_MAX,
  type EnvioAlertaRepository,
  type ItemEnvioAlerta,
} from '../../../../domain/repositories/envio-alerta.repository';

import { PrismaService } from '../prisma.service';
import type { PrismaDatabaseClient } from '../prisma-database-client';
import { executarComTratamentoPrisma } from '../prisma-error-translator';

// As duas gravações em lote seguem a mesma ordem: primeiro atualiza o que já existe
// (só linhas FALHOU), depois insere o que falta ignorando duplicadas.
// Assim uma chave já ENVIADO nunca é rebaixada nem tem as tentativas alteradas.
@Injectable()
export class PrismaEnvioAlertaRepository implements EnvioAlertaRepository {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaDatabaseClient,
  ) {}

  async chavesJaEnviadas(
    empresaId: string,
    chaves: string[],
  ): Promise<Set<string>> {
    if (chaves.length === 0) {
      return new Set();
    }

    const envios = await this.prisma.envioAlerta.findMany({
      where: {
        empresaId,
        chave: { in: chaves },
        status: StatusEnvioAlerta.ENVIADO,
      },
      select: { chave: true },
    });

    return new Set(envios.map((envio) => envio.chave));
  }

  async registrarEnvios(
    empresaId: string,
    itens: ItemEnvioAlerta[],
  ): Promise<void> {
    if (itens.length === 0) {
      return;
    }

    const agora = new Date();

    await executarComTratamentoPrisma(async () => {
      await this.prisma.envioAlerta.updateMany({
        where: {
          empresaId,
          chave: { in: itens.map((item) => item.chave) },
          status: StatusEnvioAlerta.FALHOU,
        },
        data: {
          status: StatusEnvioAlerta.ENVIADO,
          enviadoEm: agora,
          erro: null,
          tentativas: { increment: 1 },
        },
      });

      await this.prisma.envioAlerta.createMany({
        data: itens.map((item) => ({
          empresaId,
          tipo: item.tipo,
          chave: item.chave,
          status: StatusEnvioAlerta.ENVIADO,
          enviadoEm: agora,
        })),
        skipDuplicates: true,
      });
    });
  }

  async registrarFalha(
    empresaId: string,
    itens: ItemEnvioAlerta[],
    erro: string,
  ): Promise<void> {
    if (itens.length === 0) {
      return;
    }

    const erroCortado = erro.slice(0, ERRO_ENVIO_ALERTA_MAX);

    await executarComTratamentoPrisma(async () => {
      await this.prisma.envioAlerta.updateMany({
        where: {
          empresaId,
          chave: { in: itens.map((item) => item.chave) },
          status: StatusEnvioAlerta.FALHOU,
        },
        data: {
          erro: erroCortado,
          tentativas: { increment: 1 },
        },
      });

      await this.prisma.envioAlerta.createMany({
        data: itens.map((item) => ({
          empresaId,
          tipo: item.tipo,
          chave: item.chave,
          status: StatusEnvioAlerta.FALHOU,
          erro: erroCortado,
        })),
        skipDuplicates: true,
      });
    });
  }
}
