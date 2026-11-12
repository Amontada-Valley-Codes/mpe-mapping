import {
  BadGatewayException,
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  PLANO_REPOSITORY,
  type CodigoPlano,
  type PlanoRepository,
  type StripeDoPlano,
} from '../../domain/repositories/plano.repository';
import {
  GATEWAY_ASSINATURA,
  GatewayAssinaturaError,
  precosNoStripe,
  type GatewayAssinatura,
} from '../assinaturas/gateway-assinatura';
import { PrecoInvalidoError, planejarAlteracao } from './regras-preco';

@Injectable()
export class PlanosService {
  constructor(
    @Inject(PLANO_REPOSITORY)
    private readonly repositorio: PlanoRepository,
    @Inject(GATEWAY_ASSINATURA)
    private readonly gateway: GatewayAssinatura,
  ) {}

  /** Preços públicos (landing, /poder-publico, checkout). */
  async listarPublico() {
    return (await this.repositorio.listar()).map((p) => ({
      codigo: p.codigo,
      nome: p.nome,
      precoMensal: p.precoMensal,
    }));
  }

  listar() {
    return this.repositorio.listar();
  }

  async detalhar(codigo: CodigoPlano) {
    const plano = await this.repositorio.buscar(codigo);
    if (!plano) throw new NotFoundException('Plano não encontrado.');
    return { plano, historico: await this.repositorio.historico(codigo) };
  }

  /**
   * Só muda o preço no site depois que o gateway confirma. Se o gateway
   * recusar, nada é gravado.
   */
  async alterarPreco(
    codigo: CodigoPlano,
    precoNovo: number,
    autorId: string,
    agora = new Date(),
  ) {
    const plano = await this.repositorio.buscar(codigo);
    if (!plano) throw new NotFoundException('Plano não encontrado.');

    let regra: ReturnType<typeof planejarAlteracao>;
    try {
      regra = planejarAlteracao(plano.precoMensal, precoNovo, agora);
    } catch (erro) {
      if (erro instanceof PrecoInvalidoError)
        throw new BadRequestException(erro.message);
      throw erro;
    }

    // Preço no Stripe não muda: cria os preços novos (mensal e anual) e o
    // portal passa a oferecer só eles. Quem já assina muda no prazo da regra.
    let stripe: StripeDoPlano | null = null;
    if (this.gateway.configurado()) {
      try {
        stripe = await precosNoStripe(this.gateway, plano, precoNovo);
      } catch (erro) {
        if (erro instanceof GatewayAssinaturaError)
          throw new BadGatewayException(
            'O Stripe não confirmou o novo preço. Nada foi alterado.',
          );
        throw erro;
      }
    }

    return this.repositorio.registrarAlteracao({
      planoCodigo: codigo,
      precoAnterior: plano.precoMensal,
      precoNovo,
      tipo: regra.tipo,
      aplicaAssinantesEm: regra.aplicaAssinantesEm,
      statusGateway: stripe ? 'CONFIRMADO' : 'NAO_CONFIGURADO',
      autorId,
      stripe,
    });
  }
}
