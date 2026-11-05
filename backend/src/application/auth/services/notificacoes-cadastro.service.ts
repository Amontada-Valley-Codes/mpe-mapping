import { Inject, Injectable, Logger } from '@nestjs/common';

import type { UnitOfWork } from '../../../domain/repositories/unit-of-work';
import { EMAIL_SENDER } from '../../alertas/alertas.tokens';
import { EmailSenderError } from '../../alertas/errors/email-sender.error';
import type { EmailSender } from '../../alertas/ports/email-sender';
import { UNIT_OF_WORK } from '../auth.tokens';
import { montarEmailDecisaoCadastro } from '../templates/email-decisao-cadastro';

export const MAX_TENTATIVAS_NOTIFICACAO = 5;
const LOTE = 20;

export type ResultadoEnvioNotificacoes = {
  enviadas: number;
  falhas: number;
};

/**
 * Entrega as notificações gravadas (outbox) na mesma transação da decisão.
 * O envio acontece depois do commit: uma falha de e-mail nunca desfaz a
 * decisão, e o que não foi enviado é tentado de novo na próxima rodada.
 */
@Injectable()
export class NotificacoesCadastroService {
  private readonly logger = new Logger(NotificacoesCadastroService.name);

  constructor(
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(EMAIL_SENDER) private readonly emailSender: EmailSender,
  ) {}

  async enviarPendentes(): Promise<ResultadoEnvioNotificacoes> {
    const pendentes = await this.unitOfWork.executar((repos) =>
      repos.notificacoesCadastro.listarPendentes(
        MAX_TENTATIVAS_NOTIFICACAO,
        LOTE,
      ),
    );

    let enviadas = 0;
    let falhas = 0;

    for (const notificacao of pendentes) {
      // Leitura curta, fora de qualquer chamada de rede.
      const dados = await this.unitOfWork.executar(async (repos) => {
        const empresa = await repos.empresas.buscarPorId(notificacao.empresaId);
        const usuario = empresa
          ? await repos.usuarios.buscarPorId(empresa.usuarioId)
          : null;
        const decisoes = await repos.decisoes.listarPorEmpresa(
          notificacao.empresaId,
        );

        return {
          empresa,
          usuario,
          decisao: decisoes.find((item) => item.id === notificacao.decisaoId),
        };
      });

      if (!dados.empresa || !dados.usuario || !dados.decisao) {
        await this.unitOfWork.executar((repos) =>
          repos.notificacoesCadastro.registrarFalha(
            notificacao.id,
            'DADOS_AUSENTES',
          ),
        );
        falhas += 1;
        continue;
      }

      const email = montarEmailDecisaoCadastro({
        tipo: notificacao.tipo,
        nomeResponsavel: dados.usuario.nome,
        razaoSocial: dados.empresa.razaoSocial,
        motivo: dados.decisao.motivo,
        tipoDocumento: dados.decisao.tipoDocumento,
      });

      try {
        await this.emailSender.enviar({
          para: dados.usuario.email,
          assunto: email.assunto,
          html: email.html,
          texto: email.texto,
          chaveIdempotencia: `cadastro-decisao-${notificacao.id}`,
        });

        await this.unitOfWork.executar((repos) =>
          repos.notificacoesCadastro.marcarEnviada(notificacao.id, new Date()),
        );
        enviadas += 1;
      } catch (erro) {
        const codigo =
          erro instanceof EmailSenderError ? erro.motivo : 'ERRO_ENVIO';

        await this.unitOfWork.executar((repos) =>
          repos.notificacoesCadastro.registrarFalha(notificacao.id, codigo),
        );

        // Sem destinatário nem conteúdo no log.
        this.logger.warn(
          JSON.stringify({
            evento: 'notificacao_cadastro_falhou',
            notificacaoId: notificacao.id,
            motivo: codigo,
          }),
        );
        falhas += 1;
      }
    }

    return { enviadas, falhas };
  }

  /** Para quem já concluiu a decisão: tenta enviar sem nunca propagar erro. */
  async tentarEnviarSemFalhar(): Promise<void> {
    try {
      await this.enviarPendentes();
    } catch (erro) {
      this.logger.error(
        JSON.stringify({
          evento: 'envio_notificacoes_falhou',
          motivo: erro instanceof Error ? erro.name : 'desconhecido',
        }),
      );
    }
  }
}
