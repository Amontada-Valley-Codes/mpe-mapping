import { Inject, Injectable } from '@nestjs/common';

import type {
  ConsultaCnpjRepository,
  RegistrarConsultaCnpjInput,
} from '../../../../domain/repositories/consulta-cnpj.repository';

import { PrismaService } from '../prisma.service';
import type { PrismaDatabaseClient } from '../prisma-database-client';
import { executarComTratamentoPrisma } from '../prisma-error-translator';

@Injectable()
export class PrismaConsultaCnpjRepository
  implements ConsultaCnpjRepository
{
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaDatabaseClient,
  ) {}

  async registrar(
    input: RegistrarConsultaCnpjInput,
  ): Promise<void> {
    await executarComTratamentoPrisma(async () => {
      await this.prisma.consultaCnpj.create({
        data: {
          empresaId: input.empresaId,
          provedor: input.provedor,
          dadosNormalizados:
            input.dadosNormalizados as never,
          respostaHash: input.respostaHash ?? null,
          sucesso: input.sucesso,
          erroCodigo: input.erroCodigo ?? null,
          consultadoEm: input.consultadoEm,
        },
      });
    });
  }
}
