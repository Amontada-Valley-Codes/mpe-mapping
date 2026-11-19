import { StatusCadastro } from '../enums';

export type ResponsavelTransicaoCadastro = 'MPE' | 'SISTEMA' | 'ADMIN';

export type TransicaoCadastro = {
  de: StatusCadastro;
  para: StatusCadastro;
  responsaveis: readonly ResponsavelTransicaoCadastro[];
  exigeMotivo: boolean;
};

export const CADASTRO_TRANSITIONS: readonly TransicaoCadastro[] = [
  {
    de: StatusCadastro.RASCUNHO,
    para: StatusCadastro.DOCUMENTOS_PENDENTES,
    responsaveis: ['MPE'],
    exigeMotivo: false,
  },
  {
    de: StatusCadastro.DOCUMENTOS_PENDENTES,
    para: StatusCadastro.PROCESSANDO,
    responsaveis: ['SISTEMA'],
    exigeMotivo: false,
  },
  {
    de: StatusCadastro.PROCESSANDO,
    para: StatusCadastro.EM_ANALISE,
    responsaveis: ['SISTEMA'],
    exigeMotivo: false,
  },
  {
    // Aprovação automática: o cartão CNPJ foi lido e traz o CNPJ da empresa.
    de: StatusCadastro.PROCESSANDO,
    para: StatusCadastro.APROVADO,
    responsaveis: ['SISTEMA'],
    exigeMotivo: false,
  },
  {
    de: StatusCadastro.PROCESSANDO,
    para: StatusCadastro.CORRECAO_NECESSARIA,
    responsaveis: ['SISTEMA'],
    exigeMotivo: true,
  },
  {
    de: StatusCadastro.EM_ANALISE,
    para: StatusCadastro.APROVADO,
    responsaveis: ['ADMIN'],
    exigeMotivo: false,
  },
  {
    de: StatusCadastro.EM_ANALISE,
    para: StatusCadastro.REJEITADO,
    responsaveis: ['ADMIN'],
    exigeMotivo: true,
  },
  {
    de: StatusCadastro.EM_ANALISE,
    para: StatusCadastro.CORRECAO_NECESSARIA,
    responsaveis: ['ADMIN'],
    exigeMotivo: true,
  },
  {
    de: StatusCadastro.CORRECAO_NECESSARIA,
    para: StatusCadastro.PROCESSANDO,
    responsaveis: ['MPE', 'SISTEMA'],
    exigeMotivo: false,
  },
  {
    de: StatusCadastro.APROVADO,
    para: StatusCadastro.BLOQUEADO,
    responsaveis: ['ADMIN'],
    exigeMotivo: true,
  },
  {
    de: StatusCadastro.BLOQUEADO,
    para: StatusCadastro.APROVADO,
    responsaveis: ['ADMIN'],
    exigeMotivo: true,
  },
];

export function buscarTransicaoCadastro(
  atual: StatusCadastro,
  proximo: StatusCadastro,
  responsavel: ResponsavelTransicaoCadastro,
): TransicaoCadastro | null {
  return (
    CADASTRO_TRANSITIONS.find(
      (transicao) =>
        transicao.de === atual &&
        transicao.para === proximo &&
        transicao.responsaveis.includes(responsavel),
    ) ?? null
  );
}

export function podeTransicionarCadastro(
  atual: StatusCadastro,
  proximo: StatusCadastro,
  responsavel: ResponsavelTransicaoCadastro,
): boolean {
  return buscarTransicaoCadastro(atual, proximo, responsavel) !== null;
}

export function transicaoCadastroExigeMotivo(
  atual: StatusCadastro,
  proximo: StatusCadastro,
  responsavel: ResponsavelTransicaoCadastro,
): boolean {
  return (
    buscarTransicaoCadastro(atual, proximo, responsavel)?.exigeMotivo ?? false
  );
}
