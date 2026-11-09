import type { TipoAlteracaoPreco } from '../../domain/repositories/plano.repository';

/**
 * Dias entre o e-mail de aviso e a cobrança com o preço maior para quem já
 * assina. PROVISÓRIO: o prazo ainda vai ser definido; trocar só aqui.
 */
export const AVISO_AUMENTO_DIAS = 30;

export const PRECO_MINIMO = 1;
export const PRECO_MAXIMO = 10_000;

const DIA = 86_400_000;

export class PrecoInvalidoError extends Error {}

/** Valida o preço (reais, até 2 casas) e devolve em centavos inteiros. */
export function centavos(preco: number) {
  if (!Number.isFinite(preco))
    throw new PrecoInvalidoError('Informe um preço.');
  const valor = Math.round(preco * 100);
  if (Math.abs(valor - preco * 100) > 1e-6)
    throw new PrecoInvalidoError('Use no máximo duas casas decimais.');
  if (preco < PRECO_MINIMO || preco > PRECO_MAXIMO)
    throw new PrecoInvalidoError(
      `O preço deve ficar entre R$ ${PRECO_MINIMO} e R$ ${PRECO_MAXIMO}.`,
    );
  return valor;
}

/**
 * Redução: vale para todos na hora, sem aviso.
 * Aumento: vale na hora para novas assinaturas; para quem já assina, só depois
 * do aviso por e-mail (AVISO_AUMENTO_DIAS).
 */
export function planejarAlteracao(
  atual: number,
  novo: number,
  agora: Date,
  avisoDias = AVISO_AUMENTO_DIAS,
): { tipo: TipoAlteracaoPreco; aplicaAssinantesEm: Date } {
  const de = centavos(atual);
  const para = centavos(novo);
  if (de === para)
    throw new PrecoInvalidoError('O preço novo é igual ao atual.');
  return para < de
    ? { tipo: 'REDUCAO', aplicaAssinantesEm: agora }
    : {
        tipo: 'AUMENTO',
        aplicaAssinantesEm: new Date(agora.getTime() + avisoDias * DIA),
      };
}
