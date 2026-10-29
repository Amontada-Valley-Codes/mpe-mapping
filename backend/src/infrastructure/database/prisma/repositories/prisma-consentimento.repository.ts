import { Inject, Injectable } from '@nestjs/common';

import { TipoConsentimento as PrismaTipoConsentimento } from '../../../../generated/prisma/client';

import type { ConsentimentoEntity } from '../../../../domain/entities/consentimento.entity';
import { TipoConsentimento } from '../../../../domain/enums';
import type {
  ConsentimentoRepository,
  RegistrarConsentimentoInput,
} from '../../../../domain/repositories/consentimento.repository';

import { PrismaService } from '../prisma.service';
import type { PrismaDatabaseClient } from '../prisma-database-client';
import { executarComTratamentoPrisma } from '../prisma-error-translator';

type ConsentimentoPersistencia = {
  id: string;
  usuarioId: string;
  tipo: string;
  versaoTermo: string;
  concedidoEm: Date;
  revogadoEm: Date | null;
};

function paraDominio(
  registro: ConsentimentoPersistencia,
): ConsentimentoEntity {
  return {
    id: registro.id,
    usuarioId: registro.usuarioId,
    tipo: registro.tipo as TipoConsentimento,
    versaoTermo: registro.versaoTermo,
    concedidoEm: registro.concedidoEm,
    revogadoEm: registro.revogadoEm,
  };
}

@Injectable()
export class PrismaConsentimentoRepository
  implements ConsentimentoRepository
{
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaDatabaseClient,
  ) {}

  async registrar(
    input: RegistrarConsentimentoInput,
  ): Promise<ConsentimentoEntity> {
    return executarComTratamentoPrisma(async () => {
      const registro = await this.prisma.consentimento.create({
        data: {
          usuarioId: input.usuarioId,
          tipo: input.tipo as PrismaTipoConsentimento,
          versaoTermo: input.versaoTermo,
        },
      });

      return paraDominio(registro);
    });
  }

  async listarAtivosPorUsuario(
    usuarioId: string,
  ): Promise<ConsentimentoEntity[]> {
    const registros = await this.prisma.consentimento.findMany({
      where: { usuarioId, revogadoEm: null },
      orderBy: { concedidoEm: 'asc' },
    });

    return registros.map(paraDominio);
  }

  async revogarTodosDoUsuario(usuarioId: string, em: Date): Promise<number> {
    const resultado = await this.prisma.consentimento.updateMany({
      where: { usuarioId, revogadoEm: null },
      data: { revogadoEm: em },
    });

    return resultado.count;
  }
}