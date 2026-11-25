import { BadGatewayException, BadRequestException } from '@nestjs/common';
import type {
  Plano,
  PlanoRepository,
} from '../../domain/repositories/plano.repository';
import {
  GatewayAssinaturaError,
  type GatewayAssinatura,
} from '../assinaturas/gateway-assinatura';
import { PlanosService } from './planos.service';
import { AVISO_AUMENTO_DIAS, planejarAlteracao } from './regras-preco';

const agora = new Date('2026-10-28T12:00:00Z');

const gestor: Plano = {
  codigo: 'GESTOR',
  nome: 'Gestor Público',
  precoMensal: 49.9,
  stripeProdutoId: 'prod_g',
  stripePrecoMensalId: 'price_m',
  stripePrecoAnualId: 'price_a',
  stripePortalId: 'bpc_g',
  atualizadoEm: agora,
};

function montar({ configurado = true, falha = false } = {}) {
  const registrarAlteracao = jest.fn().mockImplementation((input: object) =>
    Promise.resolve({
      id: 'a1',
      autorNome: 'Admin',
      criadoEm: agora,
      ...input,
    }),
  );
  const repositorio = {
    listar: jest.fn().mockResolvedValue([gestor]),
    buscar: jest.fn().mockResolvedValue(gestor),
    registrarAlteracao,
    historico: jest.fn().mockResolvedValue([]),
  } as unknown as jest.Mocked<PlanoRepository>;
  const criarPrecos = jest.fn(() =>
    falha
      ? Promise.reject(new GatewayAssinaturaError('HTTP 400'))
      : Promise.resolve({
          produtoId: 'prod_g',
          mensalId: 'price_m2',
          anualId: 'price_a2',
        }),
  );
  const salvarPortal = jest.fn(() => Promise.resolve('bpc_g'));
  const gateway = {
    configurado: () => configurado,
    criarPrecos,
    salvarPortal,
  } as unknown as GatewayAssinatura;
  const service = new PlanosService(repositorio, gateway);
  return { service, registrarAlteracao, criarPrecos, salvarPortal };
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
  it('cria os preços novos no Stripe, atualiza o portal e grava o histórico', async () => {
    const { service, registrarAlteracao, criarPrecos, salvarPortal } = montar();
    const r = await service.alterarPreco('GESTOR', 39.9, 'admin-1', agora);
    expect(r.statusGateway).toBe('CONFIRMADO');
    expect(criarPrecos).toHaveBeenCalledWith({
      codigo: 'GESTOR',
      nome: 'Gestor Público',
      produtoId: 'prod_g',
      precoMensal: 39.9,
    });
    expect(salvarPortal).toHaveBeenCalledWith({
      configuracaoId: 'bpc_g',
      produtoId: 'prod_g',
      mensalId: 'price_m2',
      anualId: 'price_a2',
    });
    expect(registrarAlteracao).toHaveBeenCalledWith(
      expect.objectContaining({
        precoAnterior: 49.9,
        precoNovo: 39.9,
        tipo: 'REDUCAO',
        autorId: 'admin-1',
        stripe: {
          produtoId: 'prod_g',
          mensalId: 'price_m2',
          anualId: 'price_a2',
          portalId: 'bpc_g',
        },
      }),
    );
  });

  it('não muda nada quando o Stripe recusa', async () => {
    const { service, registrarAlteracao } = montar({ falha: true });
    await expect(
      service.alterarPreco('GESTOR', 39.9, 'admin-1', agora),
    ).rejects.toBeInstanceOf(BadGatewayException);
    expect(registrarAlteracao).not.toHaveBeenCalled();
  });

  it('sem chave do Stripe, grava só no Atlas (NAO_CONFIGURADO)', async () => {
    const { service, registrarAlteracao, criarPrecos } = montar({
      configurado: false,
    });
    const r = await service.alterarPreco('GESTOR', 39.9, 'admin-1', agora);
    expect(r.statusGateway).toBe('NAO_CONFIGURADO');
    expect(criarPrecos).not.toHaveBeenCalled();
    expect(registrarAlteracao).toHaveBeenCalledWith(
      expect.objectContaining({ stripe: null }),
    );
  });

  it('preço inválido vira 400 e nem chama o Stripe', async () => {
    const { service, criarPrecos } = montar();
    await expect(
      service.alterarPreco('GESTOR', 49.9, 'admin-1', agora),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(criarPrecos).not.toHaveBeenCalled();
  });

  it('lista pública não expõe os ids do Stripe', async () => {
    const { service } = montar();
    expect(await service.listarPublico()).toEqual([
      { codigo: 'GESTOR', nome: 'Gestor Público', precoMensal: 49.9 },
    ]);
  });
});
