import type {
  PaginaProcessadaEntity,
  ProcessamentoDocumentoEntity,
  TipoFalhaProcessamento,
} from '../../domain/entities/processamento-documento.entity';
import type {
  CriarProcessamentoInput,
  FiltroFalhasProcessamento,
  ProcessamentoDocumentoRepository,
  SalvarResultadoProcessamentoInput,
} from '../../domain/repositories/processamento-documento.repository';

export type AnaliseFake = Omit<
  SalvarResultadoProcessamentoInput,
  'paginas'
>;

export class FakeProcessamentoDocumentoRepository
  implements ProcessamentoDocumentoRepository
{
  public processamentos: ProcessamentoDocumentoEntity[] = [];

  public analises = new Map<string, AnaliseFake>();

  public paginas = new Map<string, PaginaProcessadaEntity[]>();

  /** Quantas vezes salvarResultado foi chamado (para provar idempotência). */
  public salvamentos = 0;

  async criar(
    input: CriarProcessamentoInput,
  ): Promise<ProcessamentoDocumentoEntity> {
    const existente = this.processamentos.find(
      (item) => item.documentoId === input.documentoId,
    );

    if (existente) {
      return existente;
    }

    const agora = new Date();

    const processamento: ProcessamentoDocumentoEntity = {
      id: crypto.randomUUID(),
      documentoId: input.documentoId,
      versao: input.versao,
      jobId: input.jobId,
      tentativas: 0,
      enfileiradoEm: null,
      iniciadoEm: null,
      concluidoEm: null,
      tipoFalha: null,
      erroCodigo: null,
      criadoEm: agora,
      atualizadoEm: agora,
    };

    this.processamentos.push(processamento);

    return processamento;
  }

  async buscarPorDocumentoId(
    documentoId: string,
  ): Promise<ProcessamentoDocumentoEntity | null> {
    return (
      this.processamentos.find((item) => item.documentoId === documentoId) ??
      null
    );
  }

  private async obter(documentoId: string) {
    const processamento = await this.buscarPorDocumentoId(documentoId);

    if (!processamento) {
      throw new Error('Processamento não encontrado no fake.');
    }

    processamento.atualizadoEm = new Date();

    return processamento;
  }

  async marcarEnfileirado(documentoId: string, quando: Date): Promise<void> {
    const processamento = await this.obter(documentoId);

    processamento.enfileiradoEm ??= quando;
  }

  async registrarTentativa(
    documentoId: string,
    tentativa: number,
    quando: Date,
  ): Promise<void> {
    const processamento = await this.obter(documentoId);

    processamento.tentativas = tentativa;
    processamento.iniciadoEm ??= quando;
  }

  async registrarFalha(
    documentoId: string,
    falha: { tipo: TipoFalhaProcessamento; codigo: string },
  ): Promise<void> {
    const processamento = await this.obter(documentoId);

    processamento.tipoFalha = falha.tipo;
    processamento.erroCodigo = falha.codigo;
  }

  async concluir(documentoId: string, quando: Date): Promise<void> {
    const processamento = await this.obter(documentoId);

    processamento.concluidoEm = quando;
    processamento.tipoFalha = null;
    processamento.erroCodigo = null;
  }

  async salvarResultado(
    input: SalvarResultadoProcessamentoInput,
  ): Promise<void> {
    await this.obter(input.documentoId);

    this.salvamentos += 1;

    const { paginas, ...analise } = input;

    this.analises.set(input.documentoId, structuredClone(analise));
    this.paginas.set(input.documentoId, structuredClone(paginas));
  }

  async listarPaginas(documentoId: string): Promise<PaginaProcessadaEntity[]> {
    return this.paginas.get(documentoId) ?? [];
  }

  async listarComFalha(
    filtro: FiltroFalhasProcessamento,
  ): Promise<ProcessamentoDocumentoEntity[]> {
    return this.processamentos
      .filter(
        (item) =>
          item.tipoFalha !== null &&
          (!filtro.apenasEncerrados || item.concluidoEm !== null),
      )
      .sort((a, b) => b.atualizadoEm.getTime() - a.atualizadoEm.getTime())
      .slice(0, filtro.limite);
  }

  async listarPendentesDeEnfileiramento(
    criadosAntesDe: Date,
    limite: number,
  ): Promise<ProcessamentoDocumentoEntity[]> {
    return this.processamentos
      .filter(
        (item) =>
          item.enfileiradoEm === null &&
          item.criadoEm.getTime() < criadosAntesDe.getTime(),
      )
      .slice(0, limite);
  }
}
