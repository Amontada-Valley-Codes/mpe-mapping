import { describe, expect, it } from '@jest/globals';

import { paraInstante } from '../../../domain/alertas/datas-alerta';
import type { LicitacaoPncp } from '../../../domain/alertas/licitacao-pncp';
import type { AvisoPrazo } from '../../../domain/alertas/regras-prazo';
import { TipoAlerta } from '../../../domain/enums';
import { criarLicitacao } from '../../../testing/builders/licitacao-pncp.builder';
import {
  LIMITE_OBJETO_EMAIL,
  montarEmailAlertas,
  type DadosEmailAlertas,
} from './email-alertas';

const URL_BASE = 'https://app.atlas.com.br';

const aviso = (licitacao: LicitacaoPncp, dias: number): AvisoPrazo => ({
  tipo: dias <= 1 ? TipoAlerta.PRAZO_1_DIA : TipoAlerta.PRAZO_3_DIAS,
  chave: `aviso:${licitacao.numeroControlePncp}`,
  licitacao,
  diasRestantes: dias,
});

const novidadesDe = (
  itens: LicitacaoPncp[],
  restantes = 0,
): DadosEmailAlertas['novidades'] => ({ itens, restantes });

function dados(
  sobrescritas: Partial<DadosEmailAlertas> = {},
): DadosEmailAlertas {
  return {
    destinatario: { nome: 'Maria da Silva' },
    avisosPrazo: [],
    novidades: novidadesDe([]),
    urlBase: URL_BASE,
    ...sobrescritas,
  };
}

const gerar = (sobrescritas: Partial<DadosEmailAlertas>) => {
  const email = montarEmailAlertas(dados(sobrescritas));

  if (!email) {
    throw new Error('Era esperado um e-mail.');
  }

  return email;
};

describe('montarEmailAlertas', () => {
  const comPrazo = (numero: string, encerramento: string) =>
    criarLicitacao({
      numeroControlePncp: numero,
      dataEncerramentoProposta: paraInstante(encerramento),
    });

  describe('quando há o que avisar', () => {
    it('deve devolver null quando não há prazos nem novidades', () => {
      expect(montarEmailAlertas(dados())).toBeNull();
    });

    it('deve recusar uma URL base inválida', () => {
      expect(() =>
        montarEmailAlertas(
          dados({
            avisosPrazo: [aviso(comPrazo('A', '2026-10-31T09:00:00'), 3)],
            urlBase: 'javascript:alert(1)',
          }),
        ),
      ).toThrow('URL base');
    });
  });

  describe('assunto', () => {
    const prazo = (n: number) =>
      Array.from({ length: n }, (_, i) =>
        aviso(comPrazo(`P${i}`, '2026-10-31T09:00:00'), 3),
      );
    const nova = (n: number) =>
      Array.from({ length: n }, (_, i) =>
        criarLicitacao({ numeroControlePncp: `N${i}` }),
      );

    it('só prazo, no singular', () => {
      expect(gerar({ avisosPrazo: prazo(1) }).assunto).toBe(
        'Atlas: o prazo de 1 oportunidade que você acompanha está acabando',
      );
    });

    it('só prazo, no plural', () => {
      expect(gerar({ avisosPrazo: prazo(3) }).assunto).toBe(
        'Atlas: os prazos de 3 oportunidades que você acompanha estão acabando',
      );
    });

    it('só novidades, no singular, com o município', () => {
      expect(gerar({ novidades: novidadesDe(nova(1)) }).assunto).toBe(
        'Atlas: 1 nova oportunidade em Amontada',
      );
    });

    it('só novidades, no plural, contando as que ficaram de fora', () => {
      expect(gerar({ novidades: novidadesDe(nova(10), 4) }).assunto).toBe(
        'Atlas: 14 novas oportunidades em Amontada',
      );
    });

    it('prazos e novidades juntos', () => {
      expect(
        gerar({ avisosPrazo: prazo(1), novidades: novidadesDe(nova(2)) })
          .assunto,
      ).toBe('Atlas: prazos e novas oportunidades');
    });

    it('deve usar "seu município" quando a licitação não traz o nome', () => {
      expect(
        gerar({
          novidades: novidadesDe([criarLicitacao({ municipioNome: '' })]),
        }).assunto,
      ).toBe('Atlas: 1 nova oportunidade em seu município');
    });

    it('não deve aceitar quebra de linha no assunto', () => {
      const { assunto } = gerar({
        novidades: novidadesDe([
          criarLicitacao({ municipioNome: 'Amontada\r\nBcc: alguem@x.com' }),
        ]),
      });

      expect(assunto).not.toMatch(/[\r\n]/);
    });
  });

  describe('saudação', () => {
    const base = {
      avisosPrazo: [aviso(comPrazo('A', '2026-10-31T09:00:00'), 3)],
    };

    it('deve usar só o primeiro nome', () => {
      const email = gerar({ ...base });

      expect(email.html).toContain('Olá, Maria,');
      expect(email.html).not.toContain('Silva');
      expect(email.texto.startsWith('Olá, Maria,')).toBe(true);
    });

    it('deve cumprimentar sem nome quando ele está vazio', () => {
      const email = gerar({ ...base, destinatario: { nome: '  ' } });

      expect(email.texto.startsWith('Olá,\n')).toBe(true);
      expect(email.html).toContain('>Olá,<');
    });
  });

  describe('prazos das acompanhadas', () => {
    it('deve mostrar objeto, órgão, data e o tempo que falta', () => {
      const email = gerar({
        avisosPrazo: [
          aviso(
            criarLicitacao({
              numeroControlePncp: 'A',
              objeto: 'AQUISIÇÃO DE MATERIAL DE LIMPEZA',
              orgaoNome: 'ESTADO DO CEARA',
              dataEncerramentoProposta: paraInstante('2026-10-31T09:00:00'),
            }),
            3,
          ),
        ],
      });

      for (const saida of [email.html, email.texto]) {
        expect(saida).toContain('AQUISIÇÃO DE MATERIAL DE LIMPEZA');
        expect(saida).toContain('ESTADO DO CEARA');
        expect(saida).toContain('Propostas até 31/10 às 09h00, em 3 dias');
      }

      expect(email.html).toContain(
        'Prazos das oportunidades que você acompanha',
      );
      expect(email.texto).toContain(
        'PRAZOS DAS OPORTUNIDADES QUE VOCÊ ACOMPANHA',
      );
    });

    it.each([
      [1, 'amanhã'],
      [0, 'hoje'],
    ])('com %s dia(s) deve dizer "%s" e destacar em âmbar', (dias, palavra) => {
      const email = gerar({
        avisosPrazo: [aviso(comPrazo('A', '2026-10-29T08:00:00'), dias)],
      });

      expect(email.html).toContain(`, ${palavra}`);
      expect(email.html).toContain('#b45309');
    });

    it('não deve destacar em âmbar com 3 dias', () => {
      const email = gerar({
        avisosPrazo: [aviso(comPrazo('A', '2026-10-31T09:00:00'), 3)],
      });

      expect(email.html).not.toContain('#b45309');
    });

    it('deve mostrar o horário de Fortaleza mesmo quando em UTC já virou o dia', () => {
      const email = gerar({
        avisosPrazo: [aviso(comPrazo('A', '2026-10-31T23:30:00'), 3)],
      });

      expect(email.texto).toContain('31/10 às 23h30');
    });

    it('deve apontar para a lista de acompanhadas', () => {
      const email = gerar({
        avisosPrazo: [aviso(comPrazo('A', '2026-10-31T09:00:00'), 3)],
      });

      expect(email.html).toContain(`href="${URL_BASE}/empresa/acompanhadas"`);
      expect(email.texto).toContain(`${URL_BASE}/empresa/acompanhadas`);
      expect(email.html).not.toContain('/empresa/oportunidades');
    });
  });

  describe('novas oportunidades', () => {
    it('deve mostrar objeto, órgão, modalidade, valor e prazo', () => {
      const email = gerar({
        novidades: novidadesDe([
          criarLicitacao({
            objeto: 'AQUISIÇÃO DE MATERIAL DE CAMA, MESA E BANHO',
            orgaoNome: 'ESTADO DO CEARA',
            modalidadeNome: 'Dispensa',
            valorEstimado: 1580,
            dataEncerramentoProposta: paraInstante('2026-11-05T09:00:00'),
          }),
        ]),
      });

      for (const saida of [email.html, email.texto]) {
        expect(saida).toContain('AQUISIÇÃO DE MATERIAL DE CAMA, MESA E BANHO');
        expect(saida).toContain(
          'ESTADO DO CEARA · Dispensa · valor estimado R$',
        );
        expect(saida).toContain('1.580,00');
        expect(saida).toContain('Propostas até 05/11 às 09h00');
      }

      expect(email.html).toContain('Novas oportunidades em Amontada');
      expect(email.texto).toContain('NOVAS OPORTUNIDADES EM AMONTADA');
    });

    it('deve avisar quando o prazo não é informado e omitir o valor ausente', () => {
      const email = gerar({
        novidades: novidadesDe([
          criarLicitacao({
            dataEncerramentoProposta: null,
            valorEstimado: null,
          }),
        ]),
      });

      expect(email.html).toContain('Prazo não informado');
      expect(email.texto).toContain('Prazo não informado');
      expect(email.html).not.toContain('valor estimado');
    });

    it.each([
      [1, 'e mais 1 oportunidade.'],
      [2, 'e mais 2 oportunidades.'],
    ])('com %s restante(s) deve dizer "%s"', (restantes, frase) => {
      const email = gerar({
        novidades: novidadesDe([criarLicitacao()], restantes),
      });

      expect(email.html).toContain(frase);
      expect(email.texto).toContain(frase);
    });

    it('não deve citar restantes quando cabe tudo', () => {
      const email = gerar({ novidades: novidadesDe([criarLicitacao()], 0) });

      expect(email.html).not.toContain('e mais');
      expect(email.texto).not.toContain('e mais');
    });

    it('deve apontar para a lista de oportunidades', () => {
      const email = gerar({ novidades: novidadesDe([criarLicitacao()]) });

      expect(email.html).toContain(`href="${URL_BASE}/empresa/oportunidades"`);
      expect(email.texto).toContain(`${URL_BASE}/empresa/oportunidades`);
      expect(email.html).not.toContain('/empresa/acompanhadas');
    });
  });

  describe('estrutura', () => {
    const completo = () =>
      gerar({
        avisosPrazo: [aviso(comPrazo('A', '2026-10-31T09:00:00'), 3)],
        novidades: novidadesDe([criarLicitacao({ numeroControlePncp: 'N' })]),
      });

    it('deve mostrar os prazos antes das novidades', () => {
      const { html, texto } = completo();

      expect(html.indexOf('Prazos das oportunidades')).toBeLessThan(
        html.indexOf('Novas oportunidades em'),
      );
      expect(texto.indexOf('PRAZOS DAS')).toBeLessThan(
        texto.indexOf('NOVAS OPORTUNIDADES'),
      );
    });

    it('deve ser um documento HTML em português com título', () => {
      const { html, assunto } = completo();

      expect(html.startsWith('<!DOCTYPE html>')).toBe(true);
      expect(html).toContain('<html lang="pt-BR">');
      expect(html).toContain(`<title>${assunto}</title>`);
    });

    it('deve trazer o link de preferências no rodapé das duas versões', () => {
      const { html, texto } = completo();

      expect(html).toContain(`href="${URL_BASE}/empresa/perfil#t-pref"`);
      expect(html).toContain('Perfil e preferências');
      expect(texto).toContain(`${URL_BASE}/empresa/perfil#t-pref`);
    });

    it('deve aceitar a URL base com barra no final', () => {
      const { html, texto } = gerar({
        avisosPrazo: [aviso(comPrazo('A', '2026-10-31T09:00:00'), 3)],
        urlBase: `${URL_BASE}/`,
      });

      expect(html).toContain(`href="${URL_BASE}/empresa/acompanhadas"`);
      expect(html + texto).not.toContain('.br//empresa');
    });

    it('a versão em texto não deve ter marcação HTML', () => {
      expect(completo().texto).not.toMatch(/<\/?[a-z][^>]*>/i);
    });
  });

  describe('segurança', () => {
    const hostil = criarLicitacao({
      numeroControlePncp: 'X',
      objeto: '<script>alert("objeto")</script>',
      orgaoNome: 'ORGAO <img src=x onerror=alert(1)> & "CIA"',
      modalidadeNome: "<b>Dispensa</b>'",
      municipioNome: '<svg onload=alert(1)>',
      linkProcesso: 'javascript:alert(1)',
      dataEncerramentoProposta: paraInstante('2026-10-31T09:00:00'),
    });

    const email = gerar({
      destinatario: { nome: '<b>Maria</b> Silva' },
      avisosPrazo: [aviso(hostil, 3)],
      novidades: novidadesDe([hostil]),
    });

    it('deve escapar todo texto que vem de fora no HTML', () => {
      for (const perigo of [
        '<script',
        '<img',
        '<svg',
        '<b>',
        'onerror=alert(1)>',
      ]) {
        expect(email.html).not.toContain(perigo);
      }

      expect(email.html).toContain('&lt;script&gt;alert(&quot;objeto&quot;)');
      expect(email.html).toContain('&amp; &quot;CIA&quot;');
      expect(email.html).toContain('Olá, &lt;b&gt;Maria&lt;/b&gt;,');
    });

    it('deve manter o assunto numa linha só e sem marcação executável', () => {
      expect(email.assunto).not.toMatch(/[\r\n]/);
    });

    it('deve descartar um link do processo com esquema perigoso', () => {
      expect(email.html).not.toContain('javascript:');
      expect(email.texto).not.toContain('javascript:');
      expect(email.html).not.toContain('Ver no PNCP');
    });

    it('deve incluir o link do processo quando é https', () => {
      const ok = gerar({
        novidades: novidadesDe([
          criarLicitacao({
            linkProcesso:
              'https://pncp.gov.br/app/editais/07954480000179/2026/25006',
          }),
        ]),
      });

      expect(ok.html).toContain(
        'href="https://pncp.gov.br/app/editais/07954480000179/2026/25006"',
      );
      expect(ok.html).toContain('Ver no PNCP');
      expect(ok.texto).toContain(
        'https://pncp.gov.br/app/editais/07954480000179/2026/25006',
      );
    });

    it('não deve deixar aspas de um link quebrar o atributo', () => {
      const ok = gerar({
        novidades: novidadesDe([
          criarLicitacao({
            linkProcesso: 'https://x.com/a"onmouseover="alert(1)',
          }),
        ]),
      });

      expect(ok.html).not.toContain('"onmouseover');
    });
  });

  describe('tamanho do conteúdo', () => {
    it('deve cortar um objeto muito longo', () => {
      const longo = 'OBJETO '.repeat(100);
      const email = gerar({
        novidades: novidadesDe([criarLicitacao({ objeto: longo })]),
      });

      expect(email.html).toContain('…');
      expect(email.html).not.toContain(longo.trim());
      expect(email.texto).toContain('…');

      const linha = email.texto
        .split('\n')
        .find((l) => l.startsWith('- OBJETO'));

      expect(linha).toBeDefined();
      expect(linha!.length).toBeLessThanOrEqual(LIMITE_OBJETO_EMAIL + 2);
    });
  });
});
