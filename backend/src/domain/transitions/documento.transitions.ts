import { StatusDocumento } from "../enums";

export type ResponsavelTransicaoDocumento =
  | "SISTEMA"
  | "ANTIVIRUS"
  | "VALIDADOR"
  | "WORKER"
  | "ADMIN";

export type TransicaoDocumento = {
  de: StatusDocumento;
  para: StatusDocumento;
  responsaveis: readonly ResponsavelTransicaoDocumento[];
};

export const DOCUMENTO_TRANSITIONS: readonly TransicaoDocumento[] = [
  {
    de: StatusDocumento.RECEBIDO,
    para: StatusDocumento.EM_QUARENTENA,
    responsaveis: ["SISTEMA"],
  },
  {
    de: StatusDocumento.EM_QUARENTENA,
    para: StatusDocumento.VALIDADO,
    responsaveis: ["ANTIVIRUS", "VALIDADOR"],
  },
  {
    de: StatusDocumento.EM_QUARENTENA,
    para: StatusDocumento.REJEITADO,
    responsaveis: ["ANTIVIRUS", "VALIDADOR"],
  },
  {
    // Falha definitiva durante a verificação de segurança (arquivo ausente ou
    // corrompido, scanner indisponível após todas as tentativas). O documento
    // continua em quarentena e nunca avança para leitura sem passar pelo scan.
    de: StatusDocumento.EM_QUARENTENA,
    para: StatusDocumento.FALHOU,
    responsaveis: ["WORKER"],
  },
  {
    de: StatusDocumento.VALIDADO,
    para: StatusDocumento.AGUARDANDO_PROCESSAMENTO,
    responsaveis: ["SISTEMA"],
  },
  {
    de: StatusDocumento.AGUARDANDO_PROCESSAMENTO,
    para: StatusDocumento.EXTRAINDO_TEXTO,
    responsaveis: ["WORKER"],
  },
  {
    de: StatusDocumento.EXTRAINDO_TEXTO,
    para: StatusDocumento.LIDO,
    responsaveis: ["WORKER"],
  },
  {
    de: StatusDocumento.EXTRAINDO_TEXTO,
    para: StatusDocumento.ILEGIVEL,
    responsaveis: ["WORKER"],
  },
  {
    de: StatusDocumento.EXTRAINDO_TEXTO,
    para: StatusDocumento.FALHOU,
    responsaveis: ["WORKER"],
  },
  {
    de: StatusDocumento.FALHOU,
    para: StatusDocumento.AGUARDANDO_PROCESSAMENTO,
    responsaveis: ["SISTEMA", "ADMIN"],
  },
];

export function podeTransicionarDocumento(
  atual: StatusDocumento,
  proximo: StatusDocumento,
  responsavel: ResponsavelTransicaoDocumento,
): boolean {
  return DOCUMENTO_TRANSITIONS.some(
    (transicao) =>
      transicao.de === atual &&
      transicao.para === proximo &&
      transicao.responsaveis.includes(responsavel),
  );
}