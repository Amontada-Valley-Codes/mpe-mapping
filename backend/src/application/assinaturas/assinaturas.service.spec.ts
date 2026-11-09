import {
  BadGatewayException,
  ConflictException,
  ForbiddenException,
  ServiceUnavailableException,
} from '@nestjs/common';

import type {
  Assinatura,
  AssinaturaRepository,
} from '../../domain/repositories/assinatura.repository';
import type { PlanoRepository } from '../../domain/repositories/plano.repository';
import { AssinaturasService } from './assinaturas.service';
import {
  GatewayAssinaturaError,
  type GatewayAssinatura,
  type StatusNoGateway,
} from './gateway-assinatura';

const agora = new Date('2026-10-29T12:00:00Z');

const pendente: Assinatura = {
  id: 'as1',
  usuarioId: 'u1',
  planoCodigo: 'GESTOR',
  status: 'PENDENTE',
  precoMensal: 49.9,
  periodicidade: 'MENSAL',
  mercadoPagoId: null,
  ativadaEm: null,
  encerradaEm: null,
  criadoEm: agora,
};

type Opcoes = {
  perfil?: string;
  configurado?: boolean;
  producao?: boolean;
  existente?: Assinatura;
  statusNoGateway?: StatusNoGateway;
  falhaGateway?: boolean;
};

function montar({
  perfil = 'CADASTRADO',
  configurado = false,
  producao = false,
  existente = pendente,
  statusNoGateway = 'authorized',
  falhaGateway = false,
}: Opcoes = {}) {
  const ativar = jest.fn((id: string) =>
    Promise.resolve({ ...existente, id, status: 'ATIVA' as const }),
  );
  const encerrar = jest.fn((id: string, status: 'PAUSADA' | 'CANCELADA') =>
    Promise.resolve({ ...existente, id, status }),
  );
  const vincularMercadoPago = jest.fn(() => Promise.resolve());
  const agendarCancelamento = jest.fn((id: string, acessoAte: Date) =>
    Promise.resolve({
      ...existente,
      id,
      status: 'CANCELADA' as const,
      encerradaEm: acessoAte,
    }),
  );
  const cancelarNoGateway = jest.fn(() =>
    falhaGateway
      ? Promise.reject(new GatewayAssinaturaError('HTTP 500'))
      : Promise.resolve(),
  );
  const criar = jest.fn(() => Promise.resolve(pendente));
  const repo = {
    assinante: jest.fn(() =>
      Promise.resolve({ id: 'u1', email: 'joana@email.com', perfil }),
    ),
    criar,
    buscar: jest.fn((id: string) =>
      Promise.resolve(id === existente.id ? existente : null),
    ),
    buscarPorMercadoPagoId: jest.fn(() => Promise.resolve(null)),
    ultimaDoUsuario: jest.fn(() => Promise.resolve(existente)),
    ativaDoUsuario: jest.fn(() =>
      Promise.resolve(existente.status === 'ATIVA' ? existente : null),
    ),
    vincularMercadoPago,
    ativar,
    encerrar,
    agendarCancelamento,
  } as unknown as AssinaturaRepository;
  const planos = {
    buscar: jest.fn(() =>
      Promise.resolve({
        codigo: 'GESTOR' as const,
        nome: 'Gestor Público',
        precoMensal: 49.9,
        mercadoPagoPlanoId: null,
        atualizadoEm: agora,
      }),
    ),
  } as unknown as PlanoRepository;
  const criarNoGateway = jest.fn(() =>
    falhaGateway
      ? Promise.reject(new GatewayAssinaturaError('HTTP 500'))
      : Promise.resolve({
          mercadoPagoId: 'mp-1',
          checkoutUrl: 'https://mp.test/checkout',
        }),
  );
  const gateway: GatewayAssinatura = {
    configurado: () => configurado,
    criar: criarNoGateway,
    cancelar: cancelarNoGateway,
    consultar: () =>
      Promise.resolve({ status: statusNoGateway, referenciaExterna: 'as1' }),
    avisoAutentico: () => true,
  };
  const service = new AssinaturasService(repo, planos, gateway, {
    urlDoSite: 'http://localhost:3000',
    producao,
  });
  return {
    service,
    ativar,
    encerrar,
    vincularMercadoPago,
    criarNoGateway,
    criar,
    agendarCancelamento,
    cancelarNoGateway,
  };
}

describe('AssinaturasService.iniciar', () => {
  it('quem já é Gestor não assina de novo', async () => {
    const { service } = montar({ perfil: 'GESTOR' });
    await expect(service.iniciar('u1')).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('só a conta grátis assina por aqui (empresa, não)', async () => {
    const { service } = montar({ perfil: 'MPE' });
    await expect(service.iniciar('u1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('em teste, sem Mercado Pago, devolve o pagamento simulado', async () => {
    const { service, criar } = montar();
    await expect(service.iniciar('u1')).resolves.toEqual({
      assinaturaId: 'as1',
      checkoutUrl:
        'http://localhost:3000/assinar/retorno?assinatura=as1&simulado=1',
      simulado: true,
    });
    expect(criar).toHaveBeenCalledWith({
      usuarioId: 'u1',
      planoCodigo: 'GESTOR',
      precoMensal: 49.9,
      periodicidade: 'MENSAL',
    });
  });

  it('em produção, sem Mercado Pago, não deixa assinar', async () => {
    const { service } = montar({ producao: true });
    await expect(service.iniciar('u1')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('com Mercado Pago, cria lá, guarda o id e devolve o link', async () => {
    const { service, criarNoGateway, vincularMercadoPago } = montar({
      configurado: true,
    });
    const r = await service.iniciar('u1');
    expect(r).toMatchObject({
      checkoutUrl: 'https://mp.test/checkout',
      simulado: false,
    });
    expect(criarNoGateway).toHaveBeenCalledWith(
      expect.objectContaining({
        assinaturaId: 'as1',
        email: 'joana@email.com',
        preco: 49.9,
        meses: 1,
        retornoUrl: 'http://localhost:3000/assinar/retorno?assinatura=as1',
      }),
    );
    expect(vincularMercadoPago).toHaveBeenCalledWith('as1', 'mp-1');
  });

  it('no anual, cobra 10 mensalidades a cada 12 meses (2 meses grátis)', async () => {
    const { service, criar, criarNoGateway } = montar({ configurado: true });
    await service.iniciar('u1', 'ANUAL');
    expect(criar).toHaveBeenCalledWith(
      expect.objectContaining({ precoMensal: 49.9, periodicidade: 'ANUAL' }),
    );
    expect(criarNoGateway).toHaveBeenCalledWith(
      expect.objectContaining({
        preco: 499,
        meses: 12,
        descricao: 'Atlas · Gestor Público (anual)',
      }),
    );
  });

  it('falha do Mercado Pago vira 502', async () => {
    const { service } = montar({ configurado: true, falhaGateway: true });
    await expect(service.iniciar('u1')).rejects.toBeInstanceOf(
      BadGatewayException,
    );
  });
});

describe('AssinaturasService.processarAviso', () => {
  it('pagamento autorizado promove a conta', async () => {
    const { service, ativar } = montar({ statusNoGateway: 'authorized' });
    await service.processarAviso('mp-1', agora);
    expect(ativar).toHaveBeenCalledWith('as1', agora);
  });

  it('cancelada no Mercado Pago mantém o acesso até o fim do período pago', async () => {
    const { service, agendarCancelamento } = montar({
      existente: {
        ...pendente,
        status: 'ATIVA',
        ativadaEm: new Date('2026-10-10T12:00:00Z'),
      },
      statusNoGateway: 'cancelled',
    });
    await service.processarAviso('mp-1', agora);
    expect(agendarCancelamento).toHaveBeenCalledWith(
      'as1',
      new Date('2026-11-10T12:00:00Z'),
    );
  });

  it('pausada no Mercado Pago volta a ser conta grátis na hora', async () => {
    const { service, encerrar } = montar({
      existente: { ...pendente, status: 'ATIVA' },
      statusNoGateway: 'paused',
    });
    await service.processarAviso('mp-1', agora);
    expect(encerrar).toHaveBeenCalledWith('as1', 'PAUSADA', agora);
  });

  it('aviso repetido não muda nada', async () => {
    const { service, ativar } = montar({
      existente: { ...pendente, status: 'ATIVA' },
      statusNoGateway: 'authorized',
    });
    await service.processarAviso('mp-1', agora);
    expect(ativar).not.toHaveBeenCalled();
  });

  it('aviso de assinatura desconhecida é ignorado', async () => {
    const { service, ativar } = montar({
      existente: { ...pendente, id: 'outra' },
    });
    await expect(service.processarAviso('mp-1', agora)).resolves.toBeNull();
    expect(ativar).not.toHaveBeenCalled();
  });
});

describe('AssinaturasService.simularPagamento', () => {
  it('em teste, ativa a assinatura da própria pessoa', async () => {
    const { service, ativar } = montar();
    await service.simularPagamento('as1', 'u1', agora);
    expect(ativar).toHaveBeenCalledWith('as1', agora);
  });

  it('não ativa a assinatura de outra pessoa', async () => {
    const { service } = montar();
    await expect(service.simularPagamento('as1', 'u2')).rejects.toThrow(
      'não encontrada',
    );
  });

  it('com Mercado Pago configurado, não existe pagamento simulado', async () => {
    const { service } = montar({ configurado: true });
    await expect(service.simularPagamento('as1', 'u1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });
});

describe('AssinaturasService.cancelar', () => {
  const ativa: Assinatura = {
    ...pendente,
    status: 'ATIVA',
    mercadoPagoId: 'mp-1',
    ativadaEm: new Date('2026-10-10T12:00:00Z'),
  };

  it('para no Mercado Pago e mantém o acesso até a próxima cobrança', async () => {
    const { service, cancelarNoGateway, agendarCancelamento } = montar({
      existente: ativa,
      configurado: true,
    });
    await expect(service.cancelar('u1', agora)).resolves.toMatchObject({
      status: 'CANCELADA',
      acessoAte: new Date('2026-11-10T12:00:00Z'),
    });
    expect(cancelarNoGateway).toHaveBeenCalledWith('mp-1');
    expect(agendarCancelamento).toHaveBeenCalled();
  });

  it('se o Mercado Pago recusar, nada muda', async () => {
    const { service, agendarCancelamento } = montar({
      existente: ativa,
      configurado: true,
      falhaGateway: true,
    });
    await expect(service.cancelar('u1', agora)).rejects.toBeInstanceOf(
      BadGatewayException,
    );
    expect(agendarCancelamento).not.toHaveBeenCalled();
  });

  it('assinatura do pagamento simulado cancela sem falar com o Mercado Pago', async () => {
    const { service, cancelarNoGateway } = montar({
      existente: { ...ativa, mercadoPagoId: null },
    });
    await service.cancelar('u1', agora);
    expect(cancelarNoGateway).not.toHaveBeenCalled();
  });

  it('sem assinatura ativa, avisa', async () => {
    const { service } = montar();
    await expect(service.cancelar('u1', agora)).rejects.toThrow(
      'não tem uma assinatura ativa',
    );
  });
});
