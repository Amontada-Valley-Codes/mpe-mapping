import {
  BadGatewayException,
  ConflictException,
  ForbiddenException,
  ServiceUnavailableException,
} from '@nestjs/common';

import { FakeEmailSender } from '../../infrastructure/providers/fake-email-sender';
import type {
  Assinatura,
  AssinaturaRepository,
} from '../../domain/repositories/assinatura.repository';
import type {
  AlteracaoParaAplicar,
  Plano,
  PlanoRepository,
} from '../../domain/repositories/plano.repository';
import { AssinaturasService, statusNoAtlas } from './assinaturas.service';
import {
  GatewayAssinaturaError,
  type AssinaturaNoGateway,
  type GatewayAssinatura,
} from './gateway-assinatura';

const agora = new Date('2026-11-12T12:00:00Z');
const fimDoPeriodo = new Date('2026-12-12T12:00:00Z');

/** Repositório em memória: guarda assinaturas e o perfil/cliente do usuário. */
function repositorioEmMemoria(perfil: string) {
  const usuario = {
    id: 'u1',
    email: 'joana@email.com',
    nome: 'Joana',
    perfil,
    stripeCustomerId: null as string | null,
  };
  const linhas: Assinatura[] = [];
  const eventos = new Set<string>();
  const copia = (l: Assinatura | undefined) => (l ? { ...l } : null);
  const atualizar = (id: string, dados: Partial<Assinatura>) => {
    const l = linhas.find((x) => x.id === id)!;
    Object.assign(l, dados);
    return Promise.resolve({ ...l });
  };
  const repo: AssinaturaRepository = {
    assinante: () => Promise.resolve({ ...usuario }),
    listarParaAdmin: () =>
      Promise.resolve({
        itens: linhas.map((l) => ({
          ...l,
          cliente: usuario.nome,
          email: usuario.email,
        })),
        total: linhas.length,
        porStatus: { PENDENTE: 0, ATIVA: 0, PAUSADA: 0, CANCELADA: 0 },
        ativasPorPlano: {
          GESTOR: { quantidade: 0, receitaMensal: 0 },
          EMPRESA: { quantidade: 0, receitaMensal: 0 },
        },
      }),
    vincularCliente: (_u, clienteId) => {
      usuario.stripeCustomerId ??= clienteId;
      return Promise.resolve(usuario.stripeCustomerId);
    },
    criar: (input) => {
      const l: Assinatura = {
        ...input,
        id: `as${linhas.length + 1}`,
        status: 'PENDENTE',
        stripeSubscriptionId: null,
        statusStripe: null,
        fimDoPeriodo: null,
        ativadaEm: null,
        encerradaEm: null,
        criadoEm: agora,
      };
      linhas.push(l);
      return Promise.resolve({ ...l });
    },
    // Cópias, como o Prisma: o que foi lido não muda depois de gravar.
    buscar: (id) => Promise.resolve(copia(linhas.find((l) => l.id === id))),
    buscarPorStripeId: (id) =>
      Promise.resolve(copia(linhas.find((l) => l.stripeSubscriptionId === id))),
    ultimaDoUsuario: () =>
      Promise.resolve(
        copia(
          [...linhas].reverse().find((l) => l.status !== 'PENDENTE') ??
            linhas.at(-1),
        ),
      ),
    temPlanoAtivo: (_u, plano) =>
      Promise.resolve(
        linhas.some((l) => l.planoCodigo === plano && l.status === 'ATIVA'),
      ),
    ativasNoStripe: (plano) =>
      Promise.resolve(
        linhas
          .filter(
            (l) =>
              l.planoCodigo === plano &&
              l.status === 'ATIVA' &&
              l.stripeSubscriptionId,
          )
          .map((l) => ({
            stripeSubscriptionId: l.stripeSubscriptionId!,
            periodicidade: l.periodicidade,
          })),
      ),
    atualizarDoStripe: (id, dados) => atualizar(id, dados),
    ativar: (id, quando) => {
      if (usuario.perfil === 'CADASTRADO') usuario.perfil = 'GESTOR';
      return atualizar(id, {
        status: 'ATIVA',
        ativadaEm: quando,
        encerradaEm: null,
      });
    },
    encerrar: (id, status, quando) => {
      if (usuario.perfil === 'GESTOR') usuario.perfil = 'CADASTRADO';
      return atualizar(id, { status, encerradaEm: quando });
    },
    agendarCancelamento: (id, acessoAte) =>
      atualizar(id, { status: 'CANCELADA', encerradaEm: acessoAte }),
    rebaixarVencidas: () => Promise.resolve(0),
    eventoProcessado: (id) => Promise.resolve(eventos.has(id)),
    registrarEvento: (id) => {
      eventos.add(id);
      return Promise.resolve();
    },
  };
  return { repo, usuario, linhas };
}

const planoGestor: Plano = {
  codigo: 'GESTOR',
  nome: 'Gestor Público',
  precoMensal: 49.9,
  stripeProdutoId: 'prod_g',
  stripePrecoMensalId: 'price_m',
  stripePrecoAnualId: 'price_a',
  stripePortalId: 'bpc_g',
  atualizadoEm: agora,
};

function montar({
  perfil = 'CADASTRADO',
  configurado = true,
  producao = false,
  carencia = false,
  plano = planoGestor,
  alteracoes = [] as AlteracaoParaAplicar[],
} = {}) {
  const memoria = repositorioEmMemoria(perfil);
  let noStripe: Partial<AssinaturaNoGateway> = {};
  const gateway = {
    configurado: () => configurado,
    criarCliente: jest.fn(() => Promise.resolve('cus_1')),
    abrirCheckout: jest.fn(() =>
      Promise.resolve('https://checkout.stripe.test/s'),
    ),
    abrirPortal: jest.fn(() =>
      Promise.resolve('https://billing.stripe.test/p'),
    ),
    consultar: jest.fn((id: string) =>
      Promise.resolve<AssinaturaNoGateway>({
        id,
        clienteId: 'cus_1',
        status: 'active',
        plano: 'GESTOR',
        periodicidade: 'MENSAL',
        valor: 49.9,
        fimDoPeriodo,
        cancelaNoFim: false,
        referencia: 'as1',
        ...noStripe,
      }),
    ),
    lerEvento: jest.fn(),
    criarPrecos: jest.fn(() =>
      Promise.resolve({
        produtoId: 'prod_g',
        mensalId: 'price_m',
        anualId: 'price_a',
      }),
    ),
    salvarPortal: jest.fn(() => Promise.resolve('bpc_g')),
    trocarPreco: jest.fn(() => Promise.resolve()),
  } satisfies GatewayAssinatura;
  const salvarStripe = jest.fn(() => Promise.resolve());
  const marcarAplicada = jest.fn(() => Promise.resolve());
  const planos = {
    buscar: jest.fn(() => Promise.resolve({ ...plano })),
    salvarStripe,
    paraAplicar: jest.fn(() => Promise.resolve(alteracoes)),
    historico: jest.fn(() => Promise.resolve([...alteracoes].reverse())),
    marcarAplicada,
  } as unknown as jest.Mocked<PlanoRepository>;
  const email = new FakeEmailSender();
  const service = new AssinaturasService(
    memoria.repo,
    planos,
    gateway,
    {
      urlDoSite: 'http://localhost:3000',
      producao,
      carenciaPastDue: carencia,
    },
    email,
  );
  const definirNoStripe = (s: Partial<AssinaturaNoGateway>) => {
    noStripe = s;
  };
  return {
    service,
    email,
    gateway,
    salvarStripe,
    marcarAplicada,
    definirNoStripe,
    ...memoria,
  };
}

/** Assina pelo Checkout e recebe o aviso de que o pagamento passou. */
async function assinarEPagar(m: ReturnType<typeof montar>) {
  await m.service.iniciar('u1');
  await m.service.processarEvento({
    id: 'evt_checkout',
    tipo: 'checkout.session.completed',
    assinaturaId: 'sub_1',
    checkout: { usuarioId: 'u1', clienteId: 'cus_1' },
  });
}

describe('statusNoAtlas', () => {
  it.each([
    ['active', false, false, 'ATIVA'],
    ['trialing', false, false, 'ATIVA'],
    ['active', true, false, 'CANCELADA'],
    ['past_due', false, false, 'PAUSADA'],
    ['past_due', false, true, 'ATIVA'],
    ['incomplete', false, false, 'PENDENTE'],
    ['canceled', false, false, 'CANCELADA'],
    ['incomplete_expired', false, false, 'CANCELADA'],
    ['unpaid', false, false, 'PAUSADA'],
    ['paused', false, false, 'PAUSADA'],
  ])(
    '%s (cancela no fim: %s, carência: %s) vira %s',
    (status, cancelaNoFim, carencia, esperado) => {
      expect(statusNoAtlas({ status, cancelaNoFim }, carencia)).toBe(esperado);
    },
  );
});

describe('AssinaturasService.iniciar', () => {
  it('abre o Checkout com o preço do ciclo e cria o cliente uma vez só', async () => {
    const m = montar();

    const r = await m.service.iniciar('u1', 'ANUAL');

    expect(r).toEqual({
      assinaturaId: 'as1',
      checkoutUrl: 'https://checkout.stripe.test/s',
      simulado: false,
    });
    expect(m.gateway.abrirCheckout).toHaveBeenCalledWith(
      expect.objectContaining({
        clienteId: 'cus_1',
        precoId: 'price_a',
        assinaturaId: 'as1',
        sucessoUrl: 'http://localhost:3000/assinar/retorno?assinatura=as1',
        cancelaUrl: 'http://localhost:3000/assinar',
      }),
    );
    // A assinatura nasce PENDENTE: quem libera o acesso é o webhook.
    expect(m.linhas[0].status).toBe('PENDENTE');
    expect(m.usuario.perfil).toBe('CADASTRADO');

    await m.service.iniciar('u1');
    expect(m.gateway.criarCliente).toHaveBeenCalledTimes(1);
  });

  it('empresa assina o plano Empresa e volta para a página dela', async () => {
    const m = montar({
      perfil: 'MPE',
      plano: { ...planoGestor, codigo: 'EMPRESA' },
    });

    await m.service.iniciar('u1');

    expect(m.linhas[0].planoCodigo).toBe('EMPRESA');
    expect(m.gateway.abrirCheckout).toHaveBeenCalledWith(
      expect.objectContaining({ cancelaUrl: 'http://localhost:3000/checkout' }),
    );
  });

  it('cria os preços e o portal no Stripe na primeira venda do plano', async () => {
    const semStripe = {
      ...planoGestor,
      stripeProdutoId: null,
      stripePrecoMensalId: null,
      stripePrecoAnualId: null,
      stripePortalId: null,
    };
    const m = montar({ plano: semStripe });

    await m.service.iniciar('u1');

    expect(m.gateway.criarPrecos).toHaveBeenCalledWith({
      codigo: 'GESTOR',
      nome: 'Gestor Público',
      produtoId: null,
      precoMensal: 49.9,
    });
    expect(m.salvarStripe).toHaveBeenCalledWith('GESTOR', {
      produtoId: 'prod_g',
      mensalId: 'price_m',
      anualId: 'price_a',
      portalId: 'bpc_g',
    });
  });

  it('recusa quem já tem assinatura aberta: o caminho é o portal', async () => {
    const m = montar({
      perfil: 'MPE',
      plano: { ...planoGestor, codigo: 'EMPRESA' },
    });
    m.definirNoStripe({ plano: 'EMPRESA' });
    await assinarEPagar(m);

    await expect(m.service.iniciar('u1')).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('recusa perfis sem plano e quem já é Gestor', async () => {
    await expect(
      montar({ perfil: 'ADMIN' }).service.iniciar('u1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      montar({ perfil: 'GESTOR' }).service.iniciar('u1'),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('sem chave: simula fora de produção e fica indisponível em produção', async () => {
    const r = await montar({ configurado: false }).service.iniciar('u1');
    expect(r.simulado).toBe(true);
    expect(r.checkoutUrl).toContain('simulado=1');

    await expect(
      montar({ configurado: false, producao: true }).service.iniciar('u1'),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('erro do Stripe vira 502', async () => {
    const m = montar();
    m.gateway.abrirCheckout.mockRejectedValueOnce(
      new GatewayAssinaturaError('card_declined'),
    );

    await expect(m.service.iniciar('u1')).rejects.toBeInstanceOf(
      BadGatewayException,
    );
  });
});

describe('AssinaturasService.processarEvento', () => {
  it('fim do checkout liga o cliente, ativa e a conta grátis vira Gestor', async () => {
    const m = montar();

    await assinarEPagar(m);

    expect(m.usuario.stripeCustomerId).toBe('cus_1');
    expect(m.linhas[0]).toMatchObject({
      status: 'ATIVA',
      stripeSubscriptionId: 'sub_1',
      statusStripe: 'active',
      fimDoPeriodo,
    });
    expect(m.usuario.perfil).toBe('GESTOR');
    expect(m.email.enviados).toEqual([]);
  });

  it('lista da admin traz as assinaturas com quem paga', async () => {
    const m = montar();
    await assinarEPagar(m);

    const lista = await m.service.listarParaAdmin({ pagina: 1, limite: 20 });

    expect(lista).toMatchObject({ total: 1, pagina: 1, totalPaginas: 1 });
    expect(lista.itens).toEqual([
      expect.objectContaining({
        status: 'ATIVA',
        cliente: 'Joana',
        email: 'joana@email.com',
      }),
    ]);
  });

  it('primeiro pagamento da empresa manda o e-mail de cadastro aprovado', async () => {
    const m = montar({
      perfil: 'MPE',
      plano: { ...planoGestor, codigo: 'EMPRESA' },
    });
    m.definirNoStripe({ plano: 'EMPRESA' });

    await assinarEPagar(m);
    // Aviso repetido do Stripe não manda de novo.
    await m.service.sincronizar('sub_1', agora);

    expect(m.email.enviados).toEqual([
      expect.objectContaining({
        para: 'joana@email.com',
        assunto: 'Seu cadastro foi aprovado',
      }),
    ]);
  });

  it('o mesmo evento repetido é ignorado', async () => {
    const m = montar();
    await assinarEPagar(m);
    m.gateway.consultar.mockClear();

    const r = await m.service.processarEvento({
      id: 'evt_checkout',
      tipo: 'checkout.session.completed',
      assinaturaId: 'sub_1',
    });

    expect(r).toEqual({ duplicado: true });
    expect(m.gateway.consultar).not.toHaveBeenCalled();
  });

  it('cancelamento no portal mantém o acesso até o fim do período', async () => {
    const m = montar();
    await assinarEPagar(m);

    m.definirNoStripe({ cancelaNoFim: true });
    await m.service.processarEvento({
      id: 'evt_2',
      tipo: 'customer.subscription.updated',
      assinaturaId: 'sub_1',
    });
    expect(m.linhas[0]).toMatchObject({
      status: 'CANCELADA',
      encerradaEm: fimDoPeriodo,
    });
    expect(m.usuario.perfil).toBe('GESTOR');

    m.definirNoStripe({ status: 'canceled' });
    await m.service.processarEvento(
      {
        id: 'evt_3',
        tipo: 'customer.subscription.deleted',
        assinaturaId: 'sub_1',
      },
      fimDoPeriodo,
    );
    expect(m.usuario.perfil).toBe('CADASTRADO');
  });

  it('renovação recusada bloqueia; com carência, mantém o acesso', async () => {
    const rigida = montar();
    await assinarEPagar(rigida);
    rigida.definirNoStripe({ status: 'past_due' });
    await rigida.service.processarEvento({
      id: 'evt_f',
      tipo: 'invoice.payment_failed',
      assinaturaId: 'sub_1',
    });
    expect(rigida.linhas[0].status).toBe('PAUSADA');
    expect(rigida.usuario.perfil).toBe('CADASTRADO');

    // Pagou depois: volta a ser Gestor.
    rigida.definirNoStripe({ status: 'active' });
    await rigida.service.processarEvento({
      id: 'evt_p',
      tipo: 'invoice.paid',
      assinaturaId: 'sub_1',
    });
    expect(rigida.usuario.perfil).toBe('GESTOR');

    const comCarencia = montar({ carencia: true });
    await assinarEPagar(comCarencia);
    comCarencia.definirNoStripe({ status: 'past_due' });
    await comCarencia.service.processarEvento({
      id: 'evt_f',
      tipo: 'invoice.payment_failed',
      assinaturaId: 'sub_1',
    });
    expect(comCarencia.linhas[0].status).toBe('ATIVA');
  });

  it('troca para o anual no portal atualiza o ciclo e o preço mensal equivalente', async () => {
    const m = montar();
    await assinarEPagar(m);

    m.definirNoStripe({ periodicidade: 'ANUAL', valor: 499 });
    await m.service.processarEvento({
      id: 'evt_4',
      tipo: 'customer.subscription.updated',
      assinaturaId: 'sub_1',
    });

    expect(m.linhas[0]).toMatchObject({
      periodicidade: 'ANUAL',
      precoMensal: 49.9,
      status: 'ATIVA',
    });
  });

  it('aviso de uma assinatura que o Atlas não conhece não quebra', async () => {
    const m = montar();
    m.definirNoStripe({ referencia: null });

    const r = await m.service.processarEvento({
      id: 'evt_x',
      tipo: 'invoice.paid',
      assinaturaId: 'sub_desconhecida',
    });

    expect(r).toEqual({ duplicado: false });
  });
});

describe('AssinaturasService.portal e aplicarPrecosVencidos', () => {
  it('abre o portal do plano e volta para a página de gerenciar', async () => {
    const m = montar();
    await assinarEPagar(m);

    const r = await m.service.portal('u1');

    expect(r.url).toBe('https://billing.stripe.test/p');
    expect(m.gateway.abrirPortal).toHaveBeenCalledWith({
      clienteId: 'cus_1',
      configuracaoId: 'bpc_g',
      retornoUrl: 'http://localhost:3000/gestor/assinatura',
    });
  });

  it('portal sem cliente no Stripe: 409', async () => {
    await expect(montar().service.portal('u1')).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('aplica o preço novo do ciclo de cada um; uma alteração antiga é só encerrada', async () => {
    const antiga = {
      id: 'alt1',
      planoCodigo: 'GESTOR' as const,
      stripePrecoMensalId: 'price_m_velho',
      stripePrecoAnualId: 'price_a_velho',
      criadoEm: new Date('2026-10-01'),
    };
    const nova = {
      ...antiga,
      id: 'alt2',
      stripePrecoMensalId: 'price_m2',
      stripePrecoAnualId: 'price_a2',
      criadoEm: new Date('2026-11-01'),
    };
    const m = montar({ alteracoes: [antiga, nova] });
    await assinarEPagar(m);

    const n = await m.service.aplicarPrecosVencidos(agora);

    expect(n).toBe(1);
    expect(m.gateway.trocarPreco).toHaveBeenCalledTimes(1);
    expect(m.gateway.trocarPreco).toHaveBeenCalledWith('sub_1', 'price_m2');
    expect(m.marcarAplicada).toHaveBeenCalledWith('alt1', agora);
    expect(m.marcarAplicada).toHaveBeenCalledWith('alt2', agora);
  });
});
