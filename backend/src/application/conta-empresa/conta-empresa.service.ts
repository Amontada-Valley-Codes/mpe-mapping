import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import {
  CONTA_EMPRESA_REPOSITORY,
  type ContaEmpresaRepository,
  type PreferenciaAlerta,
} from '../../domain/repositories/conta-empresa.repository';
import { ETIQUETAS, LIMITE_ETIQUETAS, validarEtiquetas } from './etiquetas';

export const PREFERENCIA_PADRAO: PreferenciaAlerta = {
  frequencia: 'DIARIA',
  aviso3Dias: true,
  aviso1Dia: true,
};

/** Máximo de ids aceitos de uma vez na importação do navegador. */
export const LIMITE_IMPORTACAO = 500;

const ID_OPORTUNIDADE = /^[\w.:/-]{1,120}$/;

function validarId(id: string) {
  if (!ID_OPORTUNIDADE.test(id))
    throw new BadRequestException('Identificador de oportunidade inválido.');
}

@Injectable()
export class ContaEmpresaService {
  constructor(
    @Inject(CONTA_EMPRESA_REPOSITORY)
    private readonly repositorio: ContaEmpresaRepository,
  ) {}

  listarAcompanhadas(usuarioId: string) {
    return this.repositorio.listarAcompanhadas(usuarioId);
  }

  async acompanhar(usuarioId: string, oportunidadeId: string) {
    validarId(oportunidadeId);
    await this.repositorio.acompanhar(usuarioId, oportunidadeId);
    return this.repositorio.listarAcompanhadas(usuarioId);
  }

  async deixarDeAcompanhar(usuarioId: string, oportunidadeId: string) {
    validarId(oportunidadeId);
    await this.repositorio.deixarDeAcompanhar(usuarioId, oportunidadeId);
    return this.repositorio.listarAcompanhadas(usuarioId);
  }

  async importarAcompanhadas(usuarioId: string, ids: string[]) {
    const unicos = [...new Set(ids)];
    if (unicos.length > LIMITE_IMPORTACAO)
      throw new BadRequestException(
        `Envie no máximo ${LIMITE_IMPORTACAO} oportunidades por vez.`,
      );
    unicos.forEach(validarId);
    await this.repositorio.importarAcompanhadas(usuarioId, unicos);
    return this.repositorio.listarAcompanhadas(usuarioId);
  }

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

  async preferenciaAlerta(usuarioId: string): Promise<PreferenciaAlerta> {
    return (
      (await this.repositorio.buscarPreferenciaAlerta(usuarioId)) ??
      PREFERENCIA_PADRAO
    );
  }

  async salvarPreferenciaAlerta(
    usuarioId: string,
    preferencia: PreferenciaAlerta,
  ) {
    await this.repositorio.salvarPreferenciaAlerta(usuarioId, preferencia);
    return this.preferenciaAlerta(usuarioId);
  }
}
