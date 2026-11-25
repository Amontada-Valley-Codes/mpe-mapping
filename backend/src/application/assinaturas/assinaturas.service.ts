import {
  BadGatewayException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';

import { TipoDecisaoCadastro } from '../../domain/enums';
import {
  ASSINATURA_REPOSITORY,
  type Assinatura,
  type AssinaturaRepository,
  type ListarAssinaturasAdminInput,
  type StatusAssinatura,
} from '../../domain/repositories/assinatura.repository';
import {
  PLANO_REPOSITORY,
  type CodigoPlano,
  type Plano,
  type PlanoRepository,
  type StripeDoPlano,
} from '../../domain/repositories/plano.repository';
import {
  GATEWAY_ASSINATURA,
  GatewayAssinaturaError,
  precosNoStripe,
  type AssinaturaNoGateway,
  type EventoDoGateway,
  type GatewayAssinatura,
} from './gateway-assinatura';
import {
  MESES_PAGOS_NO_ANUAL,
  proximaCobranca,
  valorDoCiclo,
  type Periodicidade,
} from './periodo';
import { EMAIL_SENDER } from '../alertas/alertas.tokens';
import type { EmailSender } from '../alertas/ports/email-sender';
import { montarEmailDecisaoCadastro } from '../auth/templates/email-decisao-cadastro';

export const CONFIG_ASSINATURA = Symbol('CONFIG_ASSINATURA');

export type ConfigAssinatura = {
  /** Endereço do site, para as páginas de volta do Stripe. */
  urlDoSite: string;
  producao: boolean;
  /** Mantém o acesso durante as novas tentativas de cobrança (past_due). */
  carenciaPastDue: boolean;
};

/** Plano de cada perfil: a conta grátis assina o Gestor; a empresa, o Empresa. */
const PLANO_DO_PERFIL: Partial<Record<string, CodigoPlano>> = {
  CADASTRADO: 'GESTOR',
  MPE: 'EMPRESA',
};

/** Onde cada plano assina e onde gerencia a assinatura no site. */
const PAGINAS: Record<CodigoPlano, { assinar: string; gerenciar: string }> = {
  GESTOR: { assinar: '/assinar', gerenciar: '/gestor/assinatura' },
  EMPRESA: { assinar: '/checkout', gerenciar: '/empresa/assinatura' },
};

/** Status do Stripe de uma assinatura que já acabou (não impede assinar de novo). */
const ENCERRADOS = new Set(['canceled', 'incomplete_expired']);

/** Como o Atlas trata cada status do Stripe. */
export function statusNoAtlas(
  s: Pick<AssinaturaNoGateway, 'status' | 'cancelaNoFim'>,
  carenciaPastDue: boolean,
): StatusAssinatura {
  switch (s.status) {
    case 'active':
    case 'trialing':
      return s.cancelaNoFim ? 'CANCELADA' : 'ATIVA';
    case 'past_due':
      return carenciaPastDue ? 'ATIVA' : 'PAUSADA';
    case 'incomplete':
      return 'PENDENTE';
    case 'canceled':
    case 'incomplete_expired':
      return 'CANCELADA';
    default:
      // unpaid, paused e qualquer status novo: o serviço não está sendo pago.
      return 'PAUSADA';
  }
}

@Injectable()
export class AssinaturasService {
  private readonly logger = new Logger(AssinaturasService.name);

  constructor(
    @Inject(ASSINATURA_REPOSITORY)
    private readonly assinaturas: AssinaturaRepository,
    @Inject(PLANO_REPOSITORY)
    private readonly planos: PlanoRepository,
    @Inject(GATEWAY_ASSINATURA)
    private readonly gateway: GatewayAssinatura,
    @Inject(CONFIG_ASSINATURA)
    private readonly config: ConfigAssinatura,
    @Inject(EMAIL_SENDER) private readonly email: EmailSender,
  ) {}

  /** Sem chave do Stripe, só fora de produção: pagamento de teste. */
  private get simulado() {
    return !this.gateway.configurado() && !this.config.producao;
  }

  /**
   * Abre a página de pagamento do Stripe para o plano do perfil. Cria a
   * assinatura PENDENTE; o acesso só muda quando o webhook confirma.
   */
  async iniciar(usuarioId: string, periodicidade: Periodicidade = 'MENSAL') {
    const assinante = await this.assinaturas.assinante(usuarioId);
    if (!assinante) throw new NotFoundException('Usuário não encontrado.');
    if (assinante.perfil === 'GESTOR')
      throw new ConflictException('Você já assina o Gestor Público.');
    const codigo = PLANO_DO_PERFIL[assinante.perfil];
    if (!codigo)
      throw new ForbiddenException(
        'A assinatura é feita pela conta grátis (Gestor Público) ou pela conta da empresa.',
      );

    const ultima = await this.assinaturas.ultimaDoUsuario(usuarioId);
    if (
      ultima?.planoCodigo === codigo &&
      (ultima.status === 'ATIVA' ||
        (ultima.statusStripe !== null && !ENCERRADOS.has(ultima.statusStripe)))
    )
      throw new ConflictException(
        'Você já tem uma assinatura. Use "Gerenciar assinatura" para trocar o ciclo, o cartão ou reativar.',
      );

    if (!this.gateway.configurado() && this.config.producao)
      throw new ServiceUnavailableException(
        'O pagamento está indisponível no momento. Tente mais tarde.',
      );

    const plano = await this.planos.buscar(codigo);
    if (!plano) throw new NotFoundException('Plano não encontrado.');

    const assinatura = await this.assinaturas.criar({
      usuarioId,
      planoCodigo: codigo,
      precoMensal: plano.precoMensal,
      periodicidade,
    });
    // A página de volta só mostra o que o webhook gravou; ela não libera nada.
    const retorno = `${this.config.urlDoSite}/assinar/retorno?assinatura=${assinatura.id}`;

    if (this.simulado)
      return {
        assinaturaId: assinatura.id,
        checkoutUrl: `${retorno}&simulado=1`,
        simulado: true,
      };

    return this.noStripe(
      'Não foi possível abrir o pagamento. Tente de novo.',
      async () => {
        const stripe = await this.stripeDoPlano(plano);
        const clienteId =
          assinante.stripeCustomerId ??
          (await this.assinaturas.vincularCliente(
            usuarioId,
            await this.gateway.criarCliente({
              usuarioId,
              email: assinante.email,
              nome: assinante.nome,
            }),
          ));
        const checkoutUrl = await this.gateway.abrirCheckout({
          clienteId,
          precoId: periodicidade === 'ANUAL' ? stripe.anualId : stripe.mensalId,
          usuarioId,
          assinaturaId: assinatura.id,
          sucessoUrl: retorno,
          cancelaUrl: `${this.config.urlDoSite}${PAGINAS[codigo].assinar}`,
        });
        return { assinaturaId: assinatura.id, checkoutUrl, simulado: false };
      },
    );
  }

  /** Portal do Stripe: trocar o cartão ou o ciclo, ver faturas e cancelar. */
  async portal(usuarioId: string) {
    const assinante = await this.assinaturas.assinante(usuarioId);
    if (!assinante?.stripeCustomerId)
      throw new ConflictException('Você ainda não tem uma assinatura paga.');

    const ultima = await this.assinaturas.ultimaDoUsuario(usuarioId);
    const codigo =
      ultima?.planoCodigo ?? PLANO_DO_PERFIL[assinante.perfil] ?? 'GESTOR';
    const plano = await this.planos.buscar(codigo);
    if (!plano) throw new NotFoundException('Plano não encontrado.');

    return this.noStripe(
      'Não foi possível abrir o portal. Tente de novo.',
      async () => {
        const stripe = await this.stripeDoPlano(plano);
        return {
          url: await this.gateway.abrirPortal({
            clienteId: assinante.stripeCustomerId!,
            configuracaoId: stripe.portalId,
            retornoUrl: `${this.config.urlDoSite}${PAGINAS[codigo].gerenciar}`,
          }),
        };
      },
    );
  }

  /**
   * Última assinatura de quem está logado: situação, próxima cobrança (se
   * ativa) ou até quando vai o acesso (se cancelada).
   */
  async minha(usuarioId: string, agora = new Date()) {
    const a = await this.assinaturas.ultimaDoUsuario(usuarioId);
    if (!a) return null;
    return {
      id: a.id,
      plano: a.planoCodigo,
      status: a.status,
      precoMensal: a.precoMensal,
      periodicidade: a.periodicidade,
      valorDoCiclo: valorDoCiclo(a.precoMensal, a.periodicidade),
      ativadaEm: a.ativadaEm,
      proximaCobranca:
        a.status === 'ATIVA'
          ? (a.fimDoPeriodo ??
            (a.ativadaEm
              ? proximaCobranca(a.ativadaEm, agora, a.periodicidade)
              : null))
          : null,
      acessoAte: a.status === 'CANCELADA' ? a.encerradaEm : null,
      // A renovação foi recusada: o Stripe ainda está tentando cobrar.
      pagamentoPendente: a.statusStripe === 'past_due',
      // Só quem já passou pelo Stripe tem portal.
      gerenciavel: a.stripeSubscriptionId !== null,
    };
  }

  /** Volta à conta grátis quem já passou do período pago (tarefa periódica). */
  rebaixarVencidas(agora = new Date()) {
    return this.assinaturas.rebaixarVencidas(agora);
  }

  /** Lista da admin: paginada, com quem paga e o resumo da base inteira. */
  async listarParaAdmin(input: ListarAssinaturasAdminInput) {
    const limite = Math.min(Math.max(input.limite, 1), 100);
    const pagina = Math.max(input.pagina, 1);
    const r = await this.assinaturas.listarParaAdmin({ ...input, pagina, limite });
    return { ...r, pagina, limite, totalPaginas: Math.ceil(r.total / limite) };
  }

  /** Só em teste, sem Stripe: confirma o pagamento na hora. */
  async simularPagamento(id: string, usuarioId: string, agora = new Date()) {
    if (!this.simulado)
      throw new ForbiddenException('Pagamento simulado indisponível.');
    const assinatura = await this.assinaturas.buscar(id);
    if (!assinatura || assinatura.usuarioId !== usuarioId)
      throw new NotFoundException('Assinatura não encontrada.');
    if (assinatura.status === 'ATIVA') return assinatura;
    return this.ativar(assinatura, agora);
  }

  /** Aviso do Stripe com a assinatura digital já conferida. */
  lerEvento(corpo: Buffer, assinatura: string | undefined) {
    return this.gateway.lerEvento(corpo, assinatura);
  }

  /**
   * Processa um aviso do Stripe. O mesmo evento pode chegar mais de uma vez:
   * o repetido é ignorado, e o evento só é gravado depois de dar certo (se
   * falhar no meio, o Stripe manda de novo).
   */
  async processarEvento(evento: EventoDoGateway, agora = new Date()) {
    if (await this.assinaturas.eventoProcessado(evento.id))
      return { duplicado: true };

    if (evento.checkout?.usuarioId)
      await this.assinaturas.vincularCliente(
        evento.checkout.usuarioId,
        evento.checkout.clienteId,
      );
    if (evento.assinaturaId) await this.sincronizar(evento.assinaturaId, agora);

    await this.assinaturas.registrarEvento(evento.id, evento.tipo);
    return { duplicado: false };
  }

  /**
   * Relê a assinatura no Stripe (não confia no corpo do aviso, que pode chegar
   * fora de ordem) e aplica no Atlas. Repetir não muda nada.
   */
  async sincronizar(stripeId: string, agora = new Date()) {
    const s = await this.gateway.consultar(stripeId);
    const existente =
      (await this.assinaturas.buscarPorStripeId(s.id)) ??
      (s.referencia ? await this.assinaturas.buscar(s.referencia) : null);
    if (!existente || !s.plano) {
      this.logger.warn(`Assinatura ${s.id} do Stripe sem par no Atlas.`);
      return null;
    }

    const a = await this.assinaturas.atualizarDoStripe(existente.id, {
      stripeSubscriptionId: s.id,
      statusStripe: s.status,
      fimDoPeriodo: s.fimDoPeriodo,
      planoCodigo: s.plano,
      periodicidade: s.periodicidade,
      precoMensal:
        s.periodicidade === 'ANUAL'
          ? Math.round((s.valor / MESES_PAGOS_NO_ANUAL) * 100) / 100
          : s.valor,
    });

    switch (statusNoAtlas(s, this.config.carenciaPastDue)) {
      case 'ATIVA':
        return a.status === 'ATIVA' ? a : this.ativar(a, agora);
      case 'PAUSADA':
        return a.status === 'PAUSADA'
          ? a
          : this.assinaturas.encerrar(a.id, 'PAUSADA', agora);
      case 'CANCELADA':
        // Encerrada no Stripe agora: rebaixa na hora. Aviso repetido de uma
        // assinatura que já estava encerrada não muda a data.
        if (ENCERRADOS.has(s.status))
          return existente.statusStripe !== null &&
            ENCERRADOS.has(existente.statusStripe)
            ? a
            : this.assinaturas.encerrar(a.id, 'CANCELADA', agora);
        // Cancelamento agendado no portal: o acesso vai até o fim do período pago.
        return a.status === 'CANCELADA' &&
          a.encerradaEm?.getTime() === s.fimDoPeriodo.getTime()
          ? a
          : this.assinaturas.agendarCancelamento(a.id, s.fimDoPeriodo);
      default:
        return a;
    }
  }

  /**
   * Quando chega o prazo de um preço novo, passa quem já assina para ele, sem
   * cobrar diferença (tarefa periódica). Devolve quantas assinaturas mudaram.
   */
  async aplicarPrecosVencidos(agora = new Date()) {
    if (!this.gateway.configurado()) return 0;
    let trocadas = 0;

    for (const alteracao of await this.planos.paraAplicar(agora)) {
      // Uma alteração mais nova do mesmo plano manda; esta só é encerrada.
      const [maisNova] = await this.planos.historico(alteracao.planoCodigo);
      if (maisNova?.id === alteracao.id)
        for (const s of await this.assinaturas.ativasNoStripe(
          alteracao.planoCodigo,
        )) {
          const precoId =
            s.periodicidade === 'ANUAL'
              ? alteracao.stripePrecoAnualId
              : alteracao.stripePrecoMensalId;
          try {
            await this.gateway.trocarPreco(s.stripeSubscriptionId, precoId);
            trocadas++;
          } catch (erro) {
            // Uma assinatura com problema não segura as outras.
            this.logger.warn(
              `Preço novo não aplicado em ${s.stripeSubscriptionId}: ${String(erro)}`,
            );
          }
        }
      await this.planos.marcarAplicada(alteracao.id, agora);
    }

    return trocadas;
  }

  /** Preços e portal do plano no Stripe; cria na primeira venda. */
  /**
   * Ativa a assinatura. No primeiro pagamento da empresa, é só agora que ela
   * recebe o e-mail de cadastro aprovado (a aprovação do cartão CNPJ não avisa).
   */
  private async ativar(a: Assinatura, agora: Date) {
    const ativa = await this.assinaturas.ativar(a.id, agora);
    if (a.status === 'PENDENTE' && a.planoCodigo === PLANO_DO_PERFIL.MPE)
      await this.avisarCadastroAprovado(a);
    return ativa;
  }

  /** Falha no envio só vira log: nunca desfaz o pagamento confirmado. */
  private async avisarCadastroAprovado(a: Assinatura) {
    try {
      const assinante = await this.assinaturas.assinante(a.usuarioId);
      if (!assinante) return;
      const email = montarEmailDecisaoCadastro({
        tipo: TipoDecisaoCadastro.APROVAR,
        nomeResponsavel: assinante.nome,
        razaoSocial: null,
        motivo: null,
        tipoDocumento: null,
      });
      await this.email.enviar({
        para: assinante.email,
        assunto: email.assunto,
        html: email.html,
        texto: email.texto,
        chaveIdempotencia: `cadastro-aprovado-${a.id}`,
      });
    } catch (erro) {
      this.logger.warn(
        `E-mail de cadastro aprovado não saiu (assinatura ${a.id}): ${erro instanceof Error ? erro.name : 'erro'}`,
      );
    }
  }

  private async stripeDoPlano(plano: Plano): Promise<StripeDoPlano> {
    const {
      stripeProdutoId,
      stripePrecoMensalId,
      stripePrecoAnualId,
      stripePortalId,
    } = plano;
    if (
      stripeProdutoId &&
      stripePrecoMensalId &&
      stripePrecoAnualId &&
      stripePortalId
    )
      return {
        produtoId: stripeProdutoId,
        mensalId: stripePrecoMensalId,
        anualId: stripePrecoAnualId,
        portalId: stripePortalId,
      };
    const stripe = await precosNoStripe(this.gateway, plano, plano.precoMensal);
    await this.planos.salvarStripe(plano.codigo, stripe);
    return stripe;
  }

  private async noStripe<T>(mensagem: string, acao: () => Promise<T>) {
    try {
      return await acao();
    } catch (erro) {
      if (erro instanceof GatewayAssinaturaError) {
        this.logger.warn(`Stripe recusou: ${erro.message}`);
        throw new BadGatewayException(mensagem);
      }
      throw erro;
    }
  }
}
