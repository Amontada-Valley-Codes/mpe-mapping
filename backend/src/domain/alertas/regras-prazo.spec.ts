import { describe, expect, it } from '@jest/globals';

import { criarLicitacao } from '../../testing/builders/licitacao-pncp.builder';
import { TipoAlerta } from '../enums/tipo-alerta.enum';
import { paraInstante } from './datas-alerta';
import {
  chaveAvisoPrazo,
  chaveResumo,
  diasAteEncerramento,
  estaAbertaParaProposta,
  selecionarAvisosDePrazo,
  tipoDoAvisoDePrazo,
} from './regras-prazo';

const agora = paraInstante('2026-10-28T10:00:00.000');

const comPrazo = (numero: string, encerramento: string | null) =>
  criarLicitacao({
    numeroControlePncp: numero,
    dataEncerramentoProposta:
      encerramento === null ? null : paraInstante(encerramento),
  });

describe('estaAbertaParaProposta', () => {
  it('deve ser verdadeira com prazo no futuro e sem homologação', () => {
    expect(estaAbertaParaProposta(criarLicitacao(), agora)).toBe(true);
  });

  it.each([
    [
      'prazo já passou',
      { dataEncerramentoProposta: paraInstante('2026-10-28T09:00:00') },
    ],
    ['prazo é exatamente agora', { dataEncerramentoProposta: agora }],
    ['sem prazo informado', { dataEncerramentoProposta: null }],
    ['já homologada', { valorHomologado: 1300 }],
  ])('deve ser falsa quando %s', (_nome, sobrescritas) => {
    expect(estaAbertaParaProposta(criarLicitacao(sobrescritas), agora)).toBe(
      false,
    );
  });
});

describe('diasAteEncerramento', () => {
  it('deve contar dias de calendário', () => {
    expect(
      diasAteEncerramento(comPrazo('A', '2026-10-31T09:00:00'), agora),
    ).toBe(3);
  });

  it('deve devolver null sem prazo', () => {
    expect(diasAteEncerramento(comPrazo('A', null), agora)).toBeNull();
  });

  it('deve considerar 1 dia mesmo faltando poucos minutos para virar o dia', () => {
    const quaseMeiaNoite = paraInstante('2026-10-28T23:59:00');

    expect(
      diasAteEncerramento(comPrazo('A', '2026-10-29T00:01:00'), quaseMeiaNoite),
    ).toBe(1);
  });
});

describe('tipoDoAvisoDePrazo', () => {
  it.each([
    [-1, null],
    [0, TipoAlerta.PRAZO_1_DIA],
    [1, TipoAlerta.PRAZO_1_DIA],
    [2, TipoAlerta.PRAZO_3_DIAS],
    [3, TipoAlerta.PRAZO_3_DIAS],
    [4, null],
    [10, null],
  ])('com %s dia(s) restantes o aviso é %s', (dias, esperado) => {
    expect(tipoDoAvisoDePrazo(dias)).toBe(esperado);
  });
});

describe('chaves', () => {
  it('deve montar a chave do aviso de prazo', () => {
    expect(
      chaveAvisoPrazo(TipoAlerta.PRAZO_3_DIAS, '07954480000179-1-025006/2026'),
    ).toBe('PRAZO_3_DIAS:07954480000179-1-025006/2026');
  });

  it('deve montar a chave do resumo com o dia de Fortaleza', () => {
    expect(chaveResumo(agora)).toBe('RESUMO:2026-10-28');
    expect(chaveResumo(paraInstante('2026-10-28T22:00:00'))).toBe(
      'RESUMO:2026-10-28',
    );
  });
});

describe('selecionarAvisosDePrazo', () => {
  const nenhumEnviado = new Set<string>();

  it('deve escolher o aviso certo para cada faixa', () => {
    const avisos = selecionarAvisosDePrazo(
      [
        comPrazo('tres', '2026-10-31T09:00:00'),
        comPrazo('dois', '2026-10-30T23:00:00'),
        comPrazo('um', '2026-10-29T08:00:00'),
        comPrazo('hoje', '2026-10-28T18:00:00'),
      ],
      agora,
      nenhumEnviado,
    );

    expect(
      avisos.map((a) => [
        a.licitacao.numeroControlePncp,
        a.tipo,
        a.diasRestantes,
      ]),
    ).toEqual([
      ['hoje', TipoAlerta.PRAZO_1_DIA, 0],
      ['um', TipoAlerta.PRAZO_1_DIA, 1],
      ['dois', TipoAlerta.PRAZO_3_DIAS, 2],
      ['tres', TipoAlerta.PRAZO_3_DIAS, 3],
    ]);
  });

  it('deve ignorar o que não é aviso de prazo', () => {
    const avisos = selecionarAvisosDePrazo(
      [
        comPrazo('longe', '2026-11-01T09:00:00'),
        comPrazo('encerrada', '2026-10-28T09:00:00'),
        comPrazo('sem-prazo', null),
        criarLicitacao({
          numeroControlePncp: 'homologada',
          dataEncerramentoProposta: paraInstante('2026-10-29T08:00:00'),
          valorHomologado: 100,
        }),
      ],
      agora,
      nenhumEnviado,
    );

    expect(avisos).toEqual([]);
  });

  it('deve preencher a chave de controle de cada aviso', () => {
    const [aviso] = selecionarAvisosDePrazo(
      [comPrazo('A', '2026-10-31T09:00:00')],
      agora,
      nenhumEnviado,
    );

    expect(aviso.chave).toBe('PRAZO_3_DIAS:A');
  });

  it('deve descartar o aviso que já foi enviado', () => {
    const avisos = selecionarAvisosDePrazo(
      [comPrazo('A', '2026-10-31T09:00:00')],
      agora,
      new Set(['PRAZO_3_DIAS:A']),
    );

    expect(avisos).toEqual([]);
  });

  it('deve enviar o aviso de 1 dia mesmo que o de 3 dias já tenha saído', () => {
    const avisos = selecionarAvisosDePrazo(
      [comPrazo('A', '2026-10-29T08:00:00')],
      agora,
      new Set(['PRAZO_3_DIAS:A']),
    );

    expect(avisos.map((a) => a.chave)).toEqual(['PRAZO_1_DIA:A']);
  });

  it('não deve mandar o aviso de 3 dias que ficou para trás', () => {
    const avisos = selecionarAvisosDePrazo(
      [comPrazo('A', '2026-10-29T08:00:00')],
      agora,
      nenhumEnviado,
    );

    expect(avisos.map((a) => a.tipo)).toEqual([TipoAlerta.PRAZO_1_DIA]);
  });

  it('deve considerar a mesma oportunidade uma vez só', () => {
    const avisos = selecionarAvisosDePrazo(
      [
        comPrazo('A', '2026-10-31T09:00:00'),
        comPrazo('A', '2026-10-31T09:00:00'),
      ],
      agora,
      nenhumEnviado,
    );

    expect(avisos).toHaveLength(1);
  });

  it('deve desempatar por horário do prazo e depois pelo número', () => {
    const avisos = selecionarAvisosDePrazo(
      [
        comPrazo('B', '2026-10-31T09:00:00'),
        comPrazo('A', '2026-10-31T09:00:00'),
        comPrazo('C', '2026-10-31T08:00:00'),
      ],
      agora,
      nenhumEnviado,
    );

    expect(avisos.map((a) => a.licitacao.numeroControlePncp)).toEqual([
      'C',
      'A',
      'B',
    ]);
  });
});
