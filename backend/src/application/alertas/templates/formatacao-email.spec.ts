import { describe, expect, it } from '@jest/globals';

import { paraInstante } from '../../../domain/alertas/datas-alerta';
import {
  cortar,
  dataHora,
  escaparHtml,
  paraUmaLinha,
  prazoRelativo,
  primeiroNome,
  urlSegura,
  valorEmReais,
} from './formatacao-email';

describe('escaparHtml', () => {
  it('deve escapar os cinco caracteres perigosos', () => {
    expect(escaparHtml(`<a href="x" onclick='y'>&</a>`)).toBe(
      '&lt;a href=&quot;x&quot; onclick=&#39;y&#39;&gt;&amp;&lt;/a&gt;',
    );
  });

  it('deve manter o texto comum, inclusive acentos', () => {
    expect(escaparHtml('Aquisição de material')).toBe('Aquisição de material');
  });

  it('não deve escapar duas vezes o que já foi escapado por outra chamada', () => {
    expect(escaparHtml('&amp;')).toBe('&amp;amp;');
  });
});

describe('cortar', () => {
  it('deve juntar espaços e quebras de linha', () => {
    expect(cortar('  a \n\n b\t c  ', 50)).toBe('a b c');
  });

  it('deve cortar com reticências respeitando o limite total', () => {
    const cortado = cortar('x'.repeat(300), 160);

    expect(cortado).toHaveLength(160);
    expect(cortado.endsWith('…')).toBe(true);
  });

  it('não deve alterar o que cabe no limite', () => {
    expect(cortar('x'.repeat(160), 160)).toBe('x'.repeat(160));
  });
});

describe('paraUmaLinha', () => {
  it('deve remover quebras de linha e caracteres de controle', () => {
    expect(paraUmaLinha('Amontada\r\nBcc: alguem@x.com\u0000')).toBe(
      'Amontada Bcc: alguem@x.com',
    );
  });
});

describe('urlSegura', () => {
  it.each([
    ['https://pncp.gov.br/app/editais/1', 'https://pncp.gov.br/app/editais/1'],
    ['http://exemplo.com.br/x', 'http://exemplo.com.br/x'],
    ['  https://exemplo.com.br  ', 'https://exemplo.com.br/'],
  ])('deve aceitar %s', (entrada, saida) => {
    expect(urlSegura(entrada)).toBe(saida);
  });

  it.each([
    'javascript:alert(1)',
    'JaVaScRiPt:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:x',
    'ftp://exemplo.com',
    'não é url',
    '',
    '//exemplo.com',
  ])('deve descartar %s', (entrada) => {
    expect(urlSegura(entrada)).toBeNull();
  });

  it('deve descartar nulo e indefinido', () => {
    expect(urlSegura(null)).toBeNull();
    expect(urlSegura(undefined)).toBeNull();
  });

  it('não deve deixar aspas soltas no endereço', () => {
    expect(urlSegura('https://x.com/a"onmouseover="y')).not.toContain('"');
  });
});

describe('primeiroNome', () => {
  it.each([
    ['Maria da Silva', 'Maria'],
    ['  João  ', 'João'],
    ['', ''],
  ])('"%s" vira "%s"', (nome, esperado) => {
    expect(primeiroNome(nome)).toBe(esperado);
  });
});

describe('dataHora', () => {
  it('deve formatar no horário de Fortaleza', () => {
    expect(dataHora(paraInstante('2026-10-31T09:00:00'))).toBe(
      '31/10 às 09h00',
    );
  });

  it('deve manter o dia de Fortaleza mesmo quando em UTC já virou o dia', () => {
    const noite = paraInstante('2026-10-31T23:30:00');

    expect(noite.toISOString()).toBe('2026-11-01T02:30:00.000Z');
    expect(dataHora(noite)).toBe('31/10 às 23h30');
  });

  it('deve usar 00h e não 24h na virada', () => {
    expect(dataHora(paraInstante('2026-11-01T00:05:00'))).toBe(
      '01/11 às 00h05',
    );
  });
});

describe('valorEmReais', () => {
  it('deve formatar em reais, no padrão brasileiro', () => {
    // O Intl separa "R$" do número com um espaço sem quebra; \s o cobre.
    expect(valorEmReais(1580).replace(/\s/g, ' ')).toBe('R$ 1.580,00');
    expect(valorEmReais(118957.48).replace(/\s/g, ' ')).toBe('R$ 118.957,48');
  });
});

describe('prazoRelativo', () => {
  it.each([
    [0, 'hoje'],
    [1, 'amanhã'],
    [2, 'em 2 dias'],
    [3, 'em 3 dias'],
  ])('%s dia(s) vira "%s"', (dias, texto) => {
    expect(prazoRelativo(dias)).toBe(texto);
  });
});
