import { BadGatewayException, BadRequestException } from '@nestjs/common';
import type {
  Plano,
  PlanoRepository,
} from '../../domain/repositories/plano.repository';
import {
  GatewayRecusouError,
  type GatewayPagamento,
} from './gateway-pagamento';
import { PlanosService } from './planos.service';
import { AVISO_AUMENTO_DIAS, planejarAlteracao } from './regras-preco';

const agora = new Date('2026-10-28T12:00:00Z');

const gestor: Plano = {
  codigo: 'GESTOR',
  nome: 'Gestor Público',
  precoMensal: 49.9,
  mercadoPagoPlanoId: 'mp-123',
  atualizadoEm: agora,
};

function montar(gateway: GatewayPagamento['atualizarPrecoPlano']) {
  const registrarAlteracao = jest.fn().mockImplementation((input: object) =>
    Promise.resolve({
      id: 'a1',
      autorNome: 'Admin',
      criadoEm: agora,
      ...input,
    }),
  );
  const repositorio: jest.Mocked<PlanoRepository> = {
    listar: jest.fn().mockResolvedValue([gestor]),
    buscar: jest.fn().mockResolvedValue(gestor),
    registrarAlteracao,
    historico: jest.fn().mockResolvedValue([]),
  };
  const service = new PlanosService(repositorio, {
    atualizarPrecoPlano: jest.fn(gateway),
  });
  return { service, registrarAlteracao };
}

describe('Regras de preço', () => {
  it('redução vale para todos na hora', () => {
    const r = planejarAlteracao(49.9, 39.9, agora);
    expect(r).toEqual({ tipo: 'REDUCAO', aplicaAssinantesEm: agora });
  });

  it('aumento vale para quem já assina só depois do aviso', () => {
    const r = planejarAlteracao(49.9, 54.9, agora);
    expect(r.tipo).toBe('AUMENTO');
    expect(r.aplicaAssinantesEm.getTime() - agora.getTime()).toBe(
      AVISO_AUMENTO_DIAS * 86_400_000,
    );
  });

  it('recusa preço igual, com mais de 2 casas ou fora da faixa', () => {
    expect(() => planejarAlteracao(49.9, 49.9, agora)).toThrow('igual');
    expect(() => planejarAlteracao(49.9, 49.999, agora)).toThrow('duas casas');
    expect(() => planejarAlteracao(49.9, 0, agora)).toThrow('entre');
  });
});

describe('PlanosService.alterarPreco', () => {
  it('grava preço e histórico depois que o Mercado Pago confirma', async () => {
    const { service, registrarAlteracao } = montar(() =>
      Promise.resolve('CONFIRMADO'),
    );
    const r = await service.alterarPreco('GESTOR', 39.9, 'admin-1', agora);
    expect(r.statusGateway).toBe('CONFIRMADO');
    expect(registrarAlteracao).toHaveBeenCalledWith(
      expect.objectContaining({
        precoAnterior: 49.9,
        precoNovo: 39.9,
        tipo: 'REDUCAO',
        autorId: 'admin-1',
      }),
    );
  });

  it('não muda nada quando o Mercado Pago recusa', async () => {
    const { service, registrarAlteracao } = montar(() =>
      Promise.reject(new GatewayRecusouError('HTTP 400')),
    );
    await expect(
      service.alterarPreco('GESTOR', 39.9, 'admin-1', agora),
    ).rejects.toBeInstanceOf(BadGatewayException);
    expect(registrarAlteracao).not.toHaveBeenCalled();
  });

  it('preço inválido vira 400 e nem chama o gateway', async () => {
    const gateway = jest.fn(() => Promise.resolve('CONFIRMADO' as const));
    const { service } = montar(gateway);
    await expect(
      service.alterarPreco('GESTOR', 49.9, 'admin-1', agora),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(gateway).not.toHaveBeenCalled();
  });

  it('lista pública não expõe o id do plano no gateway', async () => {
    const { service } = montar(() => Promise.resolve('CONFIRMADO'));
    expect(await service.listarPublico()).toEqual([
      { codigo: 'GESTOR', nome: 'Gestor Público', precoMensal: 49.9 },
    ]);
  });
});
