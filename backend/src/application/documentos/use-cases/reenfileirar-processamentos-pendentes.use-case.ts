import { Inject, Injectable, Logger } from '@nestjs/common';

import type { UnitOfWork } from '../../../domain/repositories/unit-of-work';
import { UNIT_OF_WORK } from '../../auth/auth.tokens';
import { FILA_PROCESSAMENTO_DOCUMENTO } from '../documentos.tokens';
import { FilaIndisponivelError } from '../errors/documento-processamento.errors';
import type { FilaProcessamentoDocumentoPort } from '../ports/fila-processamento-documento.port';

export const ESPERA_MINIMA_PARA_REENFILEIRAR_MS = 30_000;
export const LIMITE_POR_RODADA = 50;

/**
 * Lado "relay" do outbox: publica na fila os processamentos que foram salvos
 * mas não enfileirados (Redis fora do ar no upload). Repetir é seguro: o jobId
 * é determinístico e o worker ignora documentos já concluídos.
 */
@Injectable()
export class ReenfileirarProcessamentosPendentesUseCase {
  private readonly logger = new Logger(
    ReenfileirarProcessamentosPendentesUseCase.name,
  );

  constructor(
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(FILA_PROCESSAMENTO_DOCUMENTO)
    private readonly fila: FilaProcessamentoDocumentoPort,
  ) {}

  /** Devolve quantos foram enfileirados nesta rodada. */
  async executar(agora = new Date()): Promise<number> {
    const limite = new Date(
      agora.getTime() - ESPERA_MINIMA_PARA_REENFILEIRAR_MS,
    );

    const pendentes = await this.unitOfWork.executar((repos) =>
      repos.processamentos.listarPendentesDeEnfileiramento(
        limite,
        LIMITE_POR_RODADA,
      ),
    );

    let enfileirados = 0;

    for (const pendente of pendentes) {
      try {
        await this.fila.enfileirar({
          documentoId: pendente.documentoId,
          versao: pendente.versao,
        });

        await this.unitOfWork.executar((repos) =>
          repos.processamentos.marcarEnfileirado(
            pendente.documentoId,
            new Date(),
          ),
        );

        enfileirados += 1;
      } catch (erro) {
        if (erro instanceof FilaIndisponivelError) {
          // Sem Redis não adianta insistir nos demais; tenta na próxima rodada.
          this.logger.warn(
            JSON.stringify({
              evento: 'reenfileiramento_adiado',
              pendentes: pendentes.length,
            }),
          );
          break;
        }

        this.logger.error(
          JSON.stringify({
            evento: 'reenfileiramento_falhou',
            documentoId: pendente.documentoId,
            versao: pendente.versao,
            motivo: erro instanceof Error ? erro.name : 'desconhecido',
          }),
        );
      }
    }

    return enfileirados;
  }
}
