import { jest } from '@jest/globals';
import type { FastifyRequest } from 'fastify';

import type { CadastrarUsuarioLeveUseCase } from '../../application/cadastro-leve/cadastrar-usuario-leve.use-case';
import type { ConfirmarEmailUseCase } from '../../application/cadastro-leve/confirmar-email.use-case';
import type { DescadastrarComunicacoesUseCase } from '../../application/cadastro-leve/descadastrar-comunicacoes.use-case';
import { CadastroLeveController } from './cadastro-leve.controller';
import type { CadastrarUsuarioLeveDto } from './dtos';

const request = { id: 'req-1' } as unknown as FastifyRequest;

function montar() {
  const cadastrar = jest.fn(() =>
    Promise.resolve({
      usuarioId: 'u1',
      proximaEtapa: 'CONFIRMAR_EMAIL' as const,
    }),
  );
  const confirmar = jest.fn(() => Promise.resolve({ usuarioId: 'u1' }));
  const descadastrar = jest.fn(() => Promise.resolve({ revogados: 2 }));
  const controller = new CadastroLeveController(
    { execute: cadastrar } as unknown as CadastrarUsuarioLeveUseCase,
    { execute: confirmar } as unknown as ConfirmarEmailUseCase,
    { execute: descadastrar } as unknown as DescadastrarComunicacoesUseCase,
  );
  return { controller, cadastrar, confirmar, descadastrar };
}

describe('CadastroLeveController', () => {
  it('cria a conta e não devolve o id do usuário', async () => {
    const { controller, cadastrar } = montar();
    const dto: CadastrarUsuarioLeveDto = {
      nome: 'Maria',
      email: 'maria@email.com',
      senha: 'senha-forte-123',
      codigoMunicipio: '2301000',
      aceitaAlertas: true,
    };

    await expect(controller.criar(dto, request)).resolves.toEqual({
      data: { proximaEtapa: 'CONFIRMAR_EMAIL' },
    });
    expect(cadastrar).toHaveBeenCalledWith({ ...dto, requestId: 'req-1' });
  });

  it('confirma o e-mail pelo token', async () => {
    const { controller, confirmar } = montar();
    await expect(
      controller.confirmarEmail({ token: 'token-de-teste' }, request),
    ).resolves.toEqual({ data: { confirmado: true } });
    expect(confirmar).toHaveBeenCalledWith({
      token: 'token-de-teste',
      requestId: 'req-1',
    });
  });

  it('descadastra e diz quantos consentimentos saíram', async () => {
    const { controller } = montar();
    await expect(
      controller.descadastrarComunicacoes({ token: 'assinado.token' }, request),
    ).resolves.toEqual({ data: { revogados: 2 } });
  });
});
