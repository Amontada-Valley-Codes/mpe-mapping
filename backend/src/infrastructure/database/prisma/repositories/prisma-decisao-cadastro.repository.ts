import { Inject, Injectable } from '@nestjs/common';

import type { DecisaoCadastroEntity } from '../../../../domain/entities/decisao-cadastro.entity';
import type {
  StatusCadastro,
  TipoDecisaoCadastro,
  TipoDocumento,
} from '../../../../domain/enums';
import type {
  CriarDecisaoCadastroInput,
  DecisaoCadastroRepository,
} from '../../../../domain/repositories/decisao-cadastro.repository';
import type { DecisaoCadastro } from '../../../../generated/prisma/client';
import { executarComTratamentoPrisma } from '../prisma-error-translator';
import type { PrismaDatabaseClient } from '../prisma-database-client';
import { PrismaService } from '../prisma.service';

function paraDominio(decisao: DecisaoCadastro): DecisaoCadastroEntity {
  return {
    id: decisao.id,
    empresaId: decisao.empresaId,
    autorId: decisao.autorId,
    tipo: decisao.tipo as TipoDecisaoCadastro,
    statusAnterior: decisao.statusAnterior as StatusCadastro,
    statusNovo: decisao.statusNovo as StatusCadastro,
    motivo: decisao.motivo,
    tipoDocumento: decisao.tipoDocumento as TipoDocumento | null,
    requestId: decisao.requestId,
    criadoEm: decisao.criadoEm,
  };
}

@Injectable()
export class PrismaDecisaoCadastroRepository
  implements DecisaoCadastroRepository
{
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaDatabaseClient,
  ) {}

  async criar(
    input: CriarDecisaoCadastroInput,
  ): Promise<DecisaoCadastroEntity> {
    return executarComTratamentoPrisma(async () => {
      const decisao = await this.prisma.decisaoCadastro.create({
        data: {
          empresaId: input.empresaId,
          autorId: input.autorId,
          tipo: input.tipo,
          statusAnterior: input.statusAnterior,
          statusNovo: input.statusNovo,
          motivo: input.motivo ?? null,
          tipoDocumento: input.tipoDocumento ?? null,
          requestId: input.requestId,
        },
      });

      return paraDominio(decisao);
    });
  }

  async listarPorEmpresa(empresaId: string): Promise<DecisaoCadastroEntity[]> {
    const decisoes = await this.prisma.decisaoCadastro.findMany({
      where: { empresaId },
      orderBy: { criadoEm: 'desc' },
    });

    return decisoes.map(paraDominio);
  }

  async buscarUltimaPorEmpresa(
    empresaId: string,
  ): Promise<DecisaoCadastroEntity | null> {
    const decisao = await this.prisma.decisaoCadastro.findFirst({
      where: { empresaId },
      orderBy: { criadoEm: 'desc' },
    });

    return decisao ? paraDominio(decisao) : null;
  }
}
