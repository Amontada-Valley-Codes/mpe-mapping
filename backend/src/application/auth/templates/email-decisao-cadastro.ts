import { escaparHtml } from '../../alertas/templates/formatacao-email';
import { TipoDecisaoCadastro, TipoDocumento } from '../../../domain/enums';

export type EmailDecisaoCadastro = {
  assunto: string;
  html: string;
  texto: string;
};

export type DadosEmailDecisao = {
  tipo: TipoDecisaoCadastro;
  nomeResponsavel: string;
  razaoSocial: string | null;
  motivo: string | null;
  tipoDocumento: TipoDocumento | null;
};

const NOMES_DOCUMENTO: Record<TipoDocumento, string> = {
  [TipoDocumento.CARTAO_CNPJ]: 'Cartão CNPJ',
  [TipoDocumento.CONTRATO_SOCIAL]: 'Contrato social',
  [TipoDocumento.COMPROVANTE_ENDERECO]: 'Comprovante de endereço',
  [TipoDocumento.DOCUMENTO_SOCIO]: 'Documento do sócio',
};

export function nomeDoDocumento(tipo: TipoDocumento): string {
  return NOMES_DOCUMENTO[tipo];
}

/**
 * Textos enviados ao MPE depois da decisão do ADMIN. Só há dados que o próprio
 * MPE já conhece: nunca nomes de administradores, IDs internos ou chaves.
 */
export function montarEmailDecisaoCadastro(
  dados: DadosEmailDecisao,
): EmailDecisaoCadastro {
  const empresa = dados.razaoSocial?.trim() || 'sua empresa';
  const saudacao = `Olá, ${dados.nomeResponsavel.trim() || 'responsável'}.`;

  let assunto: string;
  let linhas: string[];

  switch (dados.tipo) {
    case TipoDecisaoCadastro.APROVAR:
      assunto = 'Seu cadastro foi aprovado';
      linhas = [
        `O cadastro de ${empresa} foi aprovado. Você já pode acessar a plataforma.`,
      ];
      break;

    case TipoDecisaoCadastro.SOLICITAR_CORRECAO:
      assunto = 'Precisamos de uma correção no seu cadastro';
      linhas = [
        `Analisamos o cadastro de ${empresa} e precisamos que você corrija um documento.`,
        ...(dados.tipoDocumento
          ? [`Documento: ${nomeDoDocumento(dados.tipoDocumento)}.`]
          : []),
        ...(dados.motivo ? [`Motivo: ${dados.motivo}`] : []),
        'Acesse a plataforma e envie o documento corrigido.',
      ];
      break;

    default:
      assunto = 'Seu cadastro não foi aprovado';
      linhas = [
        `O cadastro de ${empresa} não foi aprovado.`,
        ...(dados.motivo ? [`Motivo: ${dados.motivo}`] : []),
      ];
      break;
  }

  return {
    assunto,
    texto: [saudacao, ...linhas].join('\n\n'),
    html: [saudacao, ...linhas]
      .map((linha) => `<p>${escaparHtml(linha)}</p>`)
      .join(''),
  };
}
