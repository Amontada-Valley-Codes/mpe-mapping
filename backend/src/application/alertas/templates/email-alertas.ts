import type { LicitacaoPncp } from '../../../domain/alertas/licitacao-pncp';
import type { Novidades } from '../../../domain/alertas/regras-novidades';
import type { AvisoPrazo } from '../../../domain/alertas/regras-prazo';
import {
  cortar,
  dataHora,
  escaparHtml,
  paraUmaLinha,
  primeiroNome,
  prazoRelativo,
  urlSegura,
  valorEmReais,
} from './formatacao-email';

/** Tamanho máximo do objeto da licitação mostrado no e-mail. */
export const LIMITE_OBJETO_EMAIL = 160;

export type DadosEmailAlertas = {
  destinatario: { nome: string };
  /** Avisos de prazo das oportunidades acompanhadas. */
  avisosPrazo: readonly AvisoPrazo[];
  novidades: Novidades;
  /** Origem do frontend (ex.: https://app.atlas.com.br), para os links. */
  urlBase: string;
};

export type ConteudoEmail = {
  assunto: string;
  html: string;
  texto: string;
};

// Cores do frontend: azul-marinho, verde e âmbar para os prazos urgentes.
const COR = {
  texto: '#001e2d',
  suave: '#4a5b68',
  borda: '#c9d5e0',
  fundo: '#f4f7fa',
  verde: '#17603f',
  ambar: '#b45309',
  ambarFundo: '#fef3c7',
};

const FONTE =
  "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

/**
 * Monta o e-mail de alertas da empresa. Devolve null quando não há nada a avisar.
 * Função pura: não envia nada. Todo texto vindo de fora é escapado no HTML e os
 * links só aceitam http e https.
 */
export function montarEmailAlertas(
  dados: DadosEmailAlertas,
): ConteudoEmail | null {
  const { avisosPrazo, novidades } = dados;

  if (avisosPrazo.length === 0 && novidades.itens.length === 0) {
    return null;
  }

  const base = urlSegura(dados.urlBase);

  if (!base) {
    throw new Error('A URL base do frontend para o e-mail é inválida.');
  }

  const origem = base.replace(/\/+$/, '');
  const links = {
    acompanhadas: `${origem}/empresa/acompanhadas`,
    oportunidades: `${origem}/empresa/oportunidades`,
    preferencias: `${origem}/empresa/perfil#t-pref`,
  };

  const municipio = nomeDoMunicipio(novidades);
  const assunto = montarAssunto(avisosPrazo.length, novidades, municipio);
  const nome = primeiroNome(dados.destinatario.nome);

  return {
    assunto,
    html: montarHtml({
      assunto,
      nome,
      avisosPrazo,
      novidades,
      municipio,
      links,
    }),
    texto: montarTexto({ nome, avisosPrazo, novidades, municipio, links }),
  };
}

type Links = {
  acompanhadas: string;
  oportunidades: string;
  preferencias: string;
};

function nomeDoMunicipio(novidades: Novidades): string {
  const nome = novidades.itens[0]?.municipioNome;

  return nome ? cortar(paraUmaLinha(nome), 80) : 'seu município';
}

function montarAssunto(
  quantidadePrazos: number,
  novidades: Novidades,
  municipio: string,
): string {
  const totalNovidades = novidades.itens.length + novidades.restantes;

  if (quantidadePrazos > 0 && novidades.itens.length > 0) {
    return 'Atlas: prazos e novas oportunidades';
  }

  if (quantidadePrazos > 0) {
    return quantidadePrazos === 1
      ? 'Atlas: o prazo de 1 oportunidade que você acompanha está acabando'
      : `Atlas: os prazos de ${quantidadePrazos} oportunidades que você acompanha estão acabando`;
  }

  return totalNovidades === 1
    ? `Atlas: 1 nova oportunidade em ${municipio}`
    : `Atlas: ${totalNovidades} novas oportunidades em ${municipio}`;
}

function textoDoPrazo(licitacao: LicitacaoPncp): string {
  return licitacao.dataEncerramentoProposta
    ? `Propostas até ${dataHora(licitacao.dataEncerramentoProposta)}`
    : 'Prazo não informado';
}

function detalhesDaLicitacao(licitacao: LicitacaoPncp): string[] {
  return [
    cortar(licitacao.orgaoNome, 120),
    cortar(licitacao.modalidadeNome, 60),
    licitacao.valorEstimado === null
      ? ''
      : `valor estimado ${valorEmReais(licitacao.valorEstimado)}`,
  ].filter((parte) => parte !== '');
}

// ---------------------------------------------------------------- HTML

type EntradaHtml = {
  assunto: string;
  nome: string;
  avisosPrazo: readonly AvisoPrazo[];
  novidades: Novidades;
  municipio: string;
  links: Links;
};

function montarHtml(entrada: EntradaHtml): string {
  const { avisosPrazo, novidades, municipio, links } = entrada;
  const secoes: string[] = [];

  if (avisosPrazo.length > 0) {
    secoes.push(
      secao(
        'Prazos das oportunidades que você acompanha',
        avisosPrazo.map(itemPrazoHtml).join(''),
        link('Ver minhas acompanhadas', links.acompanhadas),
      ),
    );
  }

  if (novidades.itens.length > 0) {
    const restantes =
      novidades.restantes > 0
        ? `<p style="margin:12px 0 0;font-size:14px;color:${COR.suave};">e mais ${novidades.restantes} ${novidades.restantes === 1 ? 'oportunidade' : 'oportunidades'}.</p>`
        : '';

    secoes.push(
      secao(
        `Novas oportunidades em ${escaparHtml(municipio)}`,
        novidades.itens.map(itemNovidadeHtml).join('') + restantes,
        link('Ver todas as oportunidades', links.oportunidades),
      ),
    );
  }

  const saudacao = entrada.nome ? `Olá, ${escaparHtml(entrada.nome)},` : 'Olá,';
  const resumo = escaparHtml(
    cortar(
      avisosPrazo.length > 0
        ? avisosPrazo[0].licitacao.objeto
        : novidades.itens[0].objeto,
      90,
    ),
  );

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escaparHtml(entrada.assunto)}</title>
</head>
<body style="margin:0;padding:0;background:${COR.fundo};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${resumo}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${COR.fundo};">
<tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff;border:1px solid ${COR.borda};border-radius:12px;font-family:${FONTE};color:${COR.texto};">
<tr><td style="padding:24px 28px 4px;font-size:20px;font-weight:700;color:${COR.texto};">Atlas</td></tr>
<tr><td style="padding:8px 28px 0;font-size:16px;line-height:24px;">${saudacao}</td></tr>
${secoes.join('\n')}
<tr><td style="padding:24px 28px;border-top:1px solid ${COR.borda};font-size:13px;line-height:20px;color:${COR.suave};">Você recebe este e-mail porque ligou os alertas do Atlas. Para mudar a frequência ou desligar, acesse <a href="${escaparHtml(links.preferencias)}" style="color:${COR.verde};">Perfil e preferências</a>.</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

function secao(titulo: string, itens: string, acao: string): string {
  return `<tr><td style="padding:24px 28px 0;">
<h2 style="margin:0 0 12px;font-size:17px;line-height:24px;color:${COR.texto};">${titulo}</h2>
${itens}
<p style="margin:16px 0 0;">${acao}</p>
</td></tr>`;
}

function link(rotulo: string, url: string): string {
  return `<a href="${escaparHtml(url)}" style="font-size:15px;font-weight:600;color:${COR.verde};">${escaparHtml(rotulo)}</a>`;
}

function linkDoProcesso(licitacao: LicitacaoPncp): string {
  const url = urlSegura(licitacao.linkProcesso);

  return url
    ? `<p style="margin:6px 0 0;font-size:14px;"><a href="${escaparHtml(url)}" style="color:${COR.verde};">Ver no PNCP</a></p>`
    : '';
}

function itemPrazoHtml(aviso: AvisoPrazo): string {
  const { licitacao, diasRestantes } = aviso;
  const urgente = diasRestantes <= 1;
  const prazo = `${textoDoPrazo(licitacao)}, ${prazoRelativo(diasRestantes)}`;

  const estiloPrazo = urgente
    ? `display:inline-block;padding:2px 8px;border-radius:6px;background:${COR.ambarFundo};color:${COR.ambar};font-weight:700;`
    : `color:${COR.verde};font-weight:700;`;

  return `<div style="margin:0 0 12px;padding:0 0 0 12px;border-left:3px solid ${urgente ? COR.ambar : COR.borda};">
<p style="margin:0;font-size:15px;line-height:22px;font-weight:600;">${escaparHtml(cortar(licitacao.objeto, LIMITE_OBJETO_EMAIL))}</p>
<p style="margin:2px 0 0;font-size:14px;color:${COR.suave};">${escaparHtml(cortar(licitacao.orgaoNome, 120))}</p>
<p style="margin:6px 0 0;font-size:14px;"><span style="${estiloPrazo}">${escaparHtml(prazo)}</span></p>
${linkDoProcesso(licitacao)}
</div>`;
}

function itemNovidadeHtml(licitacao: LicitacaoPncp): string {
  const detalhes = detalhesDaLicitacao(licitacao).map(escaparHtml).join(' · ');

  return `<div style="margin:0 0 12px;padding:0 0 0 12px;border-left:3px solid ${COR.borda};">
<p style="margin:0;font-size:15px;line-height:22px;font-weight:600;">${escaparHtml(cortar(licitacao.objeto, LIMITE_OBJETO_EMAIL))}</p>
<p style="margin:2px 0 0;font-size:14px;color:${COR.suave};">${detalhes}</p>
<p style="margin:6px 0 0;font-size:14px;color:${COR.texto};">${escaparHtml(textoDoPrazo(licitacao))}</p>
${linkDoProcesso(licitacao)}
</div>`;
}

// --------------------------------------------------------------- Texto

type EntradaTexto = Omit<EntradaHtml, 'assunto'>;

function montarTexto(entrada: EntradaTexto): string {
  const { avisosPrazo, novidades, municipio, links } = entrada;
  const blocos: string[] = [entrada.nome ? `Olá, ${entrada.nome},` : 'Olá,'];

  if (avisosPrazo.length > 0) {
    blocos.push(
      [
        'PRAZOS DAS OPORTUNIDADES QUE VOCÊ ACOMPANHA',
        ...avisosPrazo.map((aviso) =>
          itemTexto(
            aviso.licitacao,
            [cortar(aviso.licitacao.orgaoNome, 120)],
            `${textoDoPrazo(aviso.licitacao)}, ${prazoRelativo(aviso.diasRestantes)}`,
          ),
        ),
        `Ver minhas acompanhadas: ${links.acompanhadas}`,
      ].join('\n\n'),
    );
  }

  if (novidades.itens.length > 0) {
    const restantes =
      novidades.restantes > 0
        ? [
            `e mais ${novidades.restantes} ${novidades.restantes === 1 ? 'oportunidade' : 'oportunidades'}.`,
          ]
        : [];

    blocos.push(
      [
        `NOVAS OPORTUNIDADES EM ${municipio.toUpperCase()}`,
        ...novidades.itens.map((licitacao) =>
          itemTexto(
            licitacao,
            [detalhesDaLicitacao(licitacao).join(' · ')],
            textoDoPrazo(licitacao),
          ),
        ),
        ...restantes,
        `Ver todas as oportunidades: ${links.oportunidades}`,
      ].join('\n\n'),
    );
  }

  blocos.push(
    `--\nVocê recebe este e-mail porque ligou os alertas do Atlas. Para mudar a frequência ou desligar: ${links.preferencias}`,
  );

  return blocos.join('\n\n');
}

function itemTexto(
  licitacao: LicitacaoPncp,
  detalhes: string[],
  prazo: string,
): string {
  const url = urlSegura(licitacao.linkProcesso);

  return [
    `- ${cortar(licitacao.objeto, LIMITE_OBJETO_EMAIL)}`,
    ...detalhes.map((detalhe) => `  ${detalhe}`),
    `  ${prazo}`,
    ...(url ? [`  ${url}`] : []),
  ].join('\n');
}
