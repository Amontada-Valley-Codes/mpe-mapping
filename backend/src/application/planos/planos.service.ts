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
} from '../../domain/repositories/plano.repository';
import {
  GATEWAY_PAGAMENTO,
  GatewayRecusouError,
  type GatewayPagamento,
} from './gateway-pagamento';
import { PrecoInvalidoError, planejarAlteracao } from './regras-preco';

@Injectable()
export class PlanosService {
  constructor(
    @Inject(PLANO_REPOSITORY)
    private readonly repositorio: PlanoRepository,
    @Inject(GATEWAY_PAGAMENTO)
    private readonly gateway: GatewayPagamento,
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

    let statusGateway: Awaited<
      ReturnType<GatewayPagamento['atualizarPrecoPlano']>
    >;
    try {
      statusGateway = await this.gateway.atualizarPrecoPlano(
        plano.mercadoPagoPlanoId,
        precoNovo,
      );
    } catch (erro) {
      if (erro instanceof GatewayRecusouError)
        throw new BadGatewayException(
          'O Mercado Pago não confirmou o novo preço. Nada foi alterado.',
        );
      throw erro;
    }

    return this.repositorio.registrarAlteracao({
      planoCodigo: codigo,
      precoAnterior: plano.precoMensal,
      precoNovo,
      tipo: regra.tipo,
      aplicaAssinantesEm: regra.aplicaAssinantesEm,
      statusGateway,
      autorId,
    });
  }
}
