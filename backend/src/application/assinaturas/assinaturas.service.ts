import {
  BadGatewayException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';

import { Perfil } from '../../domain/enums';
import {
  ASSINATURA_REPOSITORY,
  type Assinatura,
  type AssinaturaRepository,
} from '../../domain/repositories/assinatura.repository';
import {
  PLANO_REPOSITORY,
  type PlanoRepository,
} from '../../domain/repositories/plano.repository';
import {
  GATEWAY_ASSINATURA,
  GatewayAssinaturaError,
  type GatewayAssinatura,
} from './gateway-assinatura';
import {
  mesesDoCiclo,
  proximaCobranca,
  valorDoCiclo,
  type Periodicidade,
} from './periodo';

export const CONFIG_ASSINATURA = Symbol('CONFIG_ASSINATURA');

export type ConfigAssinatura = {
  /** Endereço do site, para o link de volta do pagamento. */
  urlDoSite: string;
  producao: boolean;
};

const CADASTRADO: string = Perfil.CADASTRADO;
const GESTOR: string = Perfil.GESTOR;

@Injectable()
export class AssinaturasService {
  constructor(
    @Inject(ASSINATURA_REPOSITORY)
    private readonly assinaturas: AssinaturaRepository,
    @Inject(PLANO_REPOSITORY)
    private readonly planos: PlanoRepository,
    @Inject(GATEWAY_ASSINATURA)
    private readonly gateway: GatewayAssinatura,
    @Inject(CONFIG_ASSINATURA)
    private readonly config: ConfigAssinatura,
  ) {}

  /** Sem credencial do Mercado Pago, só fora de produção: pagamento de teste. */
  private get simulado() {
    return !this.gateway.configurado() && !this.config.producao;
  }

  /**
   * Conta grátis assina o Gestor Público. Cria a assinatura PENDENTE e devolve
   * o link de pagamento; a conta só vira GESTOR quando o pagamento é confirmado.
   */
  async iniciar(usuarioId: string, periodicidade: Periodicidade = 'MENSAL') {
    const assinante = await this.assinaturas.assinante(usuarioId);
    if (!assinante) throw new NotFoundException('Usuário não encontrado.');
    if (assinante.perfil === GESTOR)
      throw new ConflictException('Você já assina o Gestor Público.');
    if (assinante.perfil !== CADASTRADO)
      throw new ForbiddenException(
        'A assinatura do Gestor Público é feita a partir da conta grátis.',
      );
    if (!this.gateway.configurado() && this.config.producao)
      throw new ServiceUnavailableException(
        'O pagamento está indisponível no momento. Tente mais tarde.',
      );

    const plano = await this.planos.buscar('GESTOR');
    if (!plano) throw new NotFoundException('Plano não encontrado.');

    const assinatura = await this.assinaturas.criar({
      usuarioId,
      planoCodigo: 'GESTOR',
      precoMensal: plano.precoMensal,
      periodicidade,
    });
    const retorno = `${this.config.urlDoSite}/assinar/retorno?assinatura=${assinatura.id}`;

    if (this.simulado)
      return {
        assinaturaId: assinatura.id,
        checkoutUrl: `${retorno}&simulado=1`,
        simulado: true,
      };

    try {
      const { mercadoPagoId, checkoutUrl } = await this.gateway.criar({
        assinaturaId: assinatura.id,
        email: assinante.email,
        preco: valorDoCiclo(plano.precoMensal, periodicidade),
        meses: mesesDoCiclo(periodicidade),
        descricao: `Atlas · ${plano.nome}${periodicidade === 'ANUAL' ? ' (anual)' : ''}`,
        retornoUrl: retorno,
      });
      await this.assinaturas.vincularMercadoPago(assinatura.id, mercadoPagoId);
      return { assinaturaId: assinatura.id, checkoutUrl, simulado: false };
    } catch (erro) {
      if (erro instanceof GatewayAssinaturaError)
        throw new BadGatewayException(
          'Não foi possível abrir o pagamento no Mercado Pago. Tente de novo.',
        );
      throw erro;
    }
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
      status: a.status,
      precoMensal: a.precoMensal,
      periodicidade: a.periodicidade,
      valorDoCiclo: valorDoCiclo(a.precoMensal, a.periodicidade),
      ativadaEm: a.ativadaEm,
      proximaCobranca:
        a.status === 'ATIVA' && a.ativadaEm
          ? proximaCobranca(a.ativadaEm, agora, a.periodicidade)
          : null,
      acessoAte: a.status === 'CANCELADA' ? a.encerradaEm : null,
    };
  }

  /**
   * Cancelar pelo Atlas: para as cobranças no Mercado Pago e mantém o acesso
   * até o fim do período já pago. Se o Mercado Pago recusar, nada muda.
   */
  async cancelar(usuarioId: string, agora = new Date()) {
    const ativa = await this.assinaturas.ativaDoUsuario(usuarioId);
    if (!ativa)
      throw new NotFoundException('Você não tem uma assinatura ativa.');

    if (ativa.mercadoPagoId) {
      if (!this.gateway.configurado())
        throw new ServiceUnavailableException(
          'Não foi possível falar com o Mercado Pago agora. Tente mais tarde.',
        );
      try {
        await this.gateway.cancelar(ativa.mercadoPagoId);
      } catch (erro) {
        if (erro instanceof GatewayAssinaturaError)
          throw new BadGatewayException(
            'O Mercado Pago não confirmou o cancelamento. Nada foi alterado.',
          );
        throw erro;
      }
    }

    const acessoAte = this.fimDoPeriodoPago(ativa, agora);
    const a = await this.assinaturas.agendarCancelamento(ativa.id, acessoAte);
    return { id: a.id, status: a.status, acessoAte };
  }

  /** Volta à conta grátis quem já passou do período pago (tarefa periódica). */
  rebaixarVencidas(agora = new Date()) {
    return this.assinaturas.rebaixarVencidas(agora);
  }

  private fimDoPeriodoPago(a: Assinatura, agora: Date) {
    return a.ativadaEm
      ? proximaCobranca(a.ativadaEm, agora, a.periodicidade)
      : agora;
  }

  /** Só em teste, sem Mercado Pago: confirma o pagamento na hora. */
  async simularPagamento(id: string, usuarioId: string, agora = new Date()) {
    if (!this.simulado)
      throw new ForbiddenException('Pagamento simulado indisponível.');
    const assinatura = await this.assinaturas.buscar(id);
    if (!assinatura || assinatura.usuarioId !== usuarioId)
      throw new NotFoundException('Assinatura não encontrada.');
    if (assinatura.status === 'ATIVA') return assinatura;
    return this.assinaturas.ativar(id, agora);
  }

  /**
   * Aviso do Mercado Pago: consulta o estado real na API (não confia no corpo
   * do aviso) e promove ou rebaixa a conta. Repetir o mesmo aviso não muda nada.
   */
  async processarAviso(
    mercadoPagoId: string,
    agora = new Date(),
  ): Promise<Assinatura | null> {
    const { status, referenciaExterna } =
      await this.gateway.consultar(mercadoPagoId);

    const assinatura =
      (await this.assinaturas.buscarPorMercadoPagoId(mercadoPagoId)) ??
      (referenciaExterna
        ? await this.assinaturas.buscar(referenciaExterna)
        : null);
    if (!assinatura) return null;
    if (!assinatura.mercadoPagoId)
      await this.assinaturas.vincularMercadoPago(assinatura.id, mercadoPagoId);

    if (status === 'authorized' && assinatura.status !== 'ATIVA')
      return this.assinaturas.ativar(assinatura.id, agora);
    if (status === 'paused' && assinatura.status !== 'PAUSADA')
      return this.assinaturas.encerrar(assinatura.id, 'PAUSADA', agora);
    // Cancelada no Mercado Pago: mesma regra do botão do Atlas, o acesso
    // segue até o fim do período já pago.
    if (status === 'cancelled' && assinatura.status !== 'CANCELADA')
      return this.assinaturas.agendarCancelamento(
        assinatura.id,
        this.fimDoPeriodoPago(assinatura, agora),
      );
    return assinatura;
  }

  avisoAutentico(input: {
    assinatura: string | undefined;
    requestId: string | undefined;
    dataId: string;
  }) {
    return this.gateway.avisoAutentico(input);
  }
}
