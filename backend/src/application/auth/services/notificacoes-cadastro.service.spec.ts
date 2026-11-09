import { jest } from '@jest/globals';

import { EmailSenderError } from '../../alertas/errors/email-sender.error';
import { TipoDecisaoCadastro } from '../../../domain/enums';
import { FakeEmailSender } from '../../../infrastructure/providers/fake-email-sender';
import { semearCadastro } from '../../../testing/builders/cadastro-admin.builder';
import { FakeUnitOfWork } from '../../../testing/fakes/fake-unit-of-work';
import {
  MAX_TENTATIVAS_NOTIFICACAO,
  NotificacoesCadastroService,
} from './notificacoes-cadastro.service';

describe('NotificacoesCadastroService', () => {
  let unitOfWork: FakeUnitOfWork;
  let email: FakeEmailSender;
  let service: NotificacoesCadastroService;

  beforeEach(() => {
    unitOfWork = new FakeUnitOfWork();
    email = new FakeEmailSender();
    service = new NotificacoesCadastroService(unitOfWork, email);
  });

  async function criarNotificacao() {
    const cenario = semearCadastro(unitOfWork);

    await unitOfWork.executar(async (repos) => {
      const decisao = await repos.decisoes.criar({
        empresaId: cenario.empresa.id,
        autorId: cenario.admin.id,
        tipo: TipoDecisaoCadastro.APROVAR,
        statusAnterior: cenario.empresa.statusCadastro,
        statusNovo: cenario.empresa.statusCadastro,
        requestId: 'req',
      });

      await repos.notificacoesCadastro.criar({
        empresaId: cenario.empresa.id,
        decisaoId: decisao.id,
        tipo: TipoDecisaoCadastro.APROVAR,
      });
    });

    return cenario;
  }

  it('envia com chave de idempotência e marca como enviada', async () => {
    await criarNotificacao();

    await expect(service.enviarPendentes()).resolves.toEqual({ enviadas: 1, falhas: 0 });

    const [notificacao] = unitOfWork.notificacoesCadastro.notificacoes;

    expect(notificacao.enviadoEm).toBeInstanceOf(Date);
    expect(email.enviados[0].chaveIdempotencia).toBe(`cadastro-decisao-${notificacao.id}`);
  });

  it('não reenvia o que já foi enviado', async () => {
    await criarNotificacao();

    await service.enviarPendentes();
    await service.enviarPendentes();

    expect(email.enviados).toHaveLength(1);
  });

  it('guarda só o código da falha e desiste depois do limite de tentativas', async () => {
    await criarNotificacao();
    jest.spyOn(email, 'enviar').mockRejectedValue(new EmailSenderError('TIMEOUT'));

    for (let i = 0; i < MAX_TENTATIVAS_NOTIFICACAO + 2; i += 1) {
      await service.enviarPendentes();
    }

    const [notificacao] = unitOfWork.notificacoesCadastro.notificacoes;

    expect(notificacao.tentativas).toBe(MAX_TENTATIVAS_NOTIFICACAO);
    expect(notificacao.ultimoErro).toBe('TIMEOUT');
    expect(notificacao.enviadoEm).toBeNull();
  });

  it('tentarEnviarSemFalhar nunca propaga erro', async () => {
    jest
      .spyOn(unitOfWork.notificacoesCadastro, 'listarPendentes')
      .mockRejectedValueOnce(new Error('banco fora'));

    await expect(service.tentarEnviarSemFalhar()).resolves.toBeUndefined();
  });
});
