import type { AcompanhadaRepository } from '../../domain/repositories/acompanhada.repository';
import type { UnitOfWork } from '../../domain/repositories/unit-of-work';
import {
  buscarEmpresaDoUsuario,
  garantirAcessoLiberado,
  garantirPlanoEmpresa,
  type PlanoEmpresaAtivo,
} from './empresa-do-usuario';
import { LimiteAcompanhadasError } from './errors/limite-acompanhadas.error';

/** Teto por empresa, para o job não consultar um número ilimitado de oportunidades. */
export const MAX_ACOMPANHADAS_POR_EMPRESA = 100;

export type ListarAcompanhadasInput = {
  usuarioId: string;
};

export type AcompanharOportunidadeInput = {
  usuarioId: string;
  numeroControlePncp: string;
};

export type DeixarDeAcompanharInput = AcompanharOportunidadeInput;

export class ListarAcompanhadasUseCase {
  constructor(
    private readonly unitOfWork: UnitOfWork,
    private readonly acompanhadas: AcompanhadaRepository,
  ) {}

  async execute(
    input: ListarAcompanhadasInput,
  ): Promise<{ numerosControlePncp: string[] }> {
    const empresa = await buscarEmpresaDoUsuario(
      this.unitOfWork,
      input.usuarioId,
    );

    return {
      numerosControlePncp: await this.acompanhadas.listarNumerosPorEmpresa(
        empresa.id,
      ),
    };
  }
}

export class AcompanharOportunidadeUseCase {
  constructor(
    private readonly unitOfWork: UnitOfWork,
    private readonly acompanhadas: AcompanhadaRepository,
    private readonly planoAtivo: PlanoEmpresaAtivo,
    private readonly limite: number = MAX_ACOMPANHADAS_POR_EMPRESA,
  ) {}

  async execute(
    input: AcompanharOportunidadeInput,
  ): Promise<{ numeroControlePncp: string }> {
    const empresa = await buscarEmpresaDoUsuario(
      this.unitOfWork,
      input.usuarioId,
    );

    garantirAcessoLiberado(empresa);
    await garantirPlanoEmpresa(this.planoAtivo, input.usuarioId);

    const atuais = await this.acompanhadas.listarNumerosPorEmpresa(empresa.id);

    // Acompanhar de novo o que já é acompanhado não conta contra o limite.
    if (
      !atuais.includes(input.numeroControlePncp) &&
      atuais.length >= this.limite
    ) {
      throw new LimiteAcompanhadasError(this.limite);
    }

    await this.acompanhadas.adicionar(empresa.id, input.numeroControlePncp);

    return { numeroControlePncp: input.numeroControlePncp };
  }
}

export class DeixarDeAcompanharOportunidadeUseCase {
  constructor(
    private readonly unitOfWork: UnitOfWork,
    private readonly acompanhadas: AcompanhadaRepository,
  ) {}

  /** Sem exigir acesso liberado: quem foi suspenso ainda pode limpar a própria lista. */
  async execute(input: DeixarDeAcompanharInput): Promise<void> {
    const empresa = await buscarEmpresaDoUsuario(
      this.unitOfWork,
      input.usuarioId,
    );

    await this.acompanhadas.remover(empresa.id, input.numeroControlePncp);
  }
}
