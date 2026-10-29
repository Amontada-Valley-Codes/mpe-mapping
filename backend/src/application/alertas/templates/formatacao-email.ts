import { FUSO_ALERTAS } from '../../../domain/alertas/datas-alerta';

const ESCAPES_HTML: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/** Escapa o que vai dentro do HTML ou de um atributo. Todo texto de fora passa por aqui. */
export function escaparHtml(valor: string): string {
  return valor.replace(/[&<>"']/g, (caractere) => ESCAPES_HTML[caractere]);
}

/** Junta espaços e quebras de linha e corta com reticências se passar do limite. */
export function cortar(valor: string, limite: number): string {
  const limpo = valor.replace(/\s+/g, ' ').trim();

  return limpo.length > limite
    ? `${limpo.slice(0, limite - 1).trimEnd()}…`
    : limpo;
}

/** Uma linha só, sem caracteres de controle: serve para o assunto do e-mail. */
export function paraUmaLinha(valor: string): string {
  const semControle = Array.from(valor, (caractere) => {
    const codigo = caractere.charCodeAt(0);

    return codigo < 32 || codigo === 127 ? ' ' : caractere;
  }).join('');

  return semControle.replace(/\s+/g, ' ').trim();
}

/** Só aceita http e https. Qualquer outro esquema (javascript:, data:...) é descartado. */
export function urlSegura(valor: string | null | undefined): string | null {
  if (!valor) {
    return null;
  }

  try {
    const url = new URL(valor.trim());

    return url.protocol === 'https:' || url.protocol === 'http:'
      ? url.href
      : null;
  } catch {
    return null;
  }
}

export function primeiroNome(nome: string): string {
  return nome.trim().split(/\s+/)[0] ?? '';
}

const formatadorDeData = new Intl.DateTimeFormat('pt-BR', {
  timeZone: FUSO_ALERTAS,
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** Ex.: "31/10 às 09h00", no horário de Fortaleza. */
export function dataHora(instante: Date): string {
  const partes = Object.fromEntries(
    formatadorDeData
      .formatToParts(instante)
      .map((parte) => [parte.type, parte.value]),
  ) as Record<string, string>;

  return `${partes.day}/${partes.month} às ${partes.hour}h${partes.minute}`;
}

const formatadorDeReais = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

export function valorEmReais(valor: number): string {
  return formatadorDeReais.format(valor);
}

/** 0 = hoje, 1 = amanhã, 3 = em 3 dias. */
export function prazoRelativo(dias: number): string {
  if (dias <= 0) {
    return 'hoje';
  }

  return dias === 1 ? 'amanhã' : `em ${dias} dias`;
}
