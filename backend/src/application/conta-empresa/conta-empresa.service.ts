import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import {
  CONTA_EMPRESA_REPOSITORY,
  type ContaEmpresaRepository,
} from '../../domain/repositories/conta-empresa.repository';
import { ETIQUETAS, LIMITE_ETIQUETAS, validarEtiquetas } from './etiquetas';

/** Etiquetas da empresa. Acompanhadas e alertas estão no módulo de alertas. */
@Injectable()
export class ContaEmpresaService {
  constructor(
    @Inject(CONTA_EMPRESA_REPOSITORY)
    private readonly repositorio: ContaEmpresaRepository,
  ) {}

  async etiquetas(usuarioId: string) {
    return {
      selecionadas: await this.repositorio.listarEtiquetas(usuarioId),
      disponiveis: [...ETIQUETAS],
      limite: LIMITE_ETIQUETAS,
    };
  }

  async salvarEtiquetas(usuarioId: string, valores: string[]) {
    const { unicas, invalidas } = validarEtiquetas(valores);
    if (invalidas.length)
      throw new BadRequestException(
        `Etiqueta fora da lista: ${invalidas.join(', ')}.`,
      );
    if (unicas.length > LIMITE_ETIQUETAS)
      throw new BadRequestException(
        `Escolha até ${LIMITE_ETIQUETAS} etiquetas.`,
      );
    await this.repositorio.substituirEtiquetas(usuarioId, unicas);
    return this.etiquetas(usuarioId);
  }
}
