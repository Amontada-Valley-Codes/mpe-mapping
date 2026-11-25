import { beforeEach, describe, expect, it } from '@jest/globals';

import { AuditAction } from '../../../domain/audit/audit-event';
import { Perfil, StatusUsuario } from '../../../domain/enums';
import { HmacAssinadorDeRedefinicaoSenha } from '../../../infrastructure/auth/hmac-assinador-de-redefinicao-senha';
import { FakeUnitOfWork } from '../../../testing/fakes/fake-unit-of-work';
import type {
  EmailSender,
  MensagemEmail,
} from '../../alertas/ports/email-sender';
import { TokenRedefinicaoSenhaInvalidoError } from '../errors/token-redefinicao-senha-invalido.error';
import type { PasswordHasher } from '../ports/password-hasher';
import { RedefinicaoSenhaService } from './redefinicao-senha.service';

const passwordHasher: PasswordHasher = {
  hash: (senha) => Promise.resolve(`hash:${senha}`),
  verify: (hash, senha) => Promise.resolve(hash === `hash:${senha}`),
  needsRehash: () => Promise.resolve(false),
};

// O envio não é aguardado pelo serviço: deixa a promessa terminar.
const esperarEnvio = () => new Promise((resolve) => setImmediate(resolve));

describe('RedefinicaoSenhaService', () => {
  let unitOfWork: FakeUnitOfWork;
  let enviados: MensagemEmail[];
  let servico: RedefinicaoSenhaService;
  let usuarioId: string;

  beforeEach(async () => {
    unitOfWork = new FakeUnitOfWork();
    enviados = [];
    const emailSender: EmailSender = {
      enviar: (mensagem) => {
        enviados.push(mensagem);
        return Promise.resolve();
      },
    };
    servico = new RedefinicaoSenhaService(
      unitOfWork,
      passwordHasher,
      new HmacAssinadorDeRedefinicaoSenha('s'.repeat(32)),
      emailSender,
      'https://atlas.exemplo',
    );
    const usuario = await unitOfWork.usuarios.criar({
      nome: 'Maria',
      email: 'maria@exemplo.com',
      emailNormalizado: 'maria@exemplo.com',
      senhaHash: await passwordHasher.hash('senha-antiga-1'),
      perfil: Perfil.CADASTRADO,
      status: StatusUsuario.ATIVO,
    });
    usuarioId = usuario.id;
    await unitOfWork.sessoes.criar({
      usuarioId,
      refreshTokenHash: 'h',
      expiraEm: new Date(Date.now() + 60_000),
    });
  });

  async function pedirToken(): Promise<string> {
    await servico.solicitar('  Maria@Exemplo.com ');
    await esperarEnvio();
    const link = /https:\/\/atlas\.exemplo\/redefinir-senha\?token=(\S+)/.exec(
      enviados[0]?.texto ?? '',
    );
    return decodeURIComponent(link![1]);
  }

  it('manda o link, troca a senha, encerra as sessões e audita', async () => {
    const token = await pedirToken();

    await servico.redefinir({
      token,
      senha: 'senha-nova-123',
      requestId: 'r1',
    });

    const auth =
      await unitOfWork.usuarios.buscarParaAutenticacaoPorId(usuarioId);
    expect(auth?.senhaHash).toBe('hash:senha-nova-123');
    expect(unitOfWork.sessoes.sessoes.every((s) => s.revogadaEm)).toBe(true);
    expect(unitOfWork.auditorias.auditorias.at(-1)?.acao).toBe(
      AuditAction.SENHA_REDEFINIDA,
    );
    expect(enviados[0].para).toBe('Maria@Exemplo.com');
  });

  it('o mesmo link não serve duas vezes', async () => {
    const token = await pedirToken();
    await servico.redefinir({
      token,
      senha: 'senha-nova-123',
      requestId: 'r1',
    });

    await expect(
      servico.redefinir({ token, senha: 'outra-senha-456', requestId: 'r2' }),
    ).rejects.toBeInstanceOf(TokenRedefinicaoSenhaInvalidoError);
  });

  it('e-mail desconhecido ou conta bloqueada: responde igual e não envia nada', async () => {
    await servico.solicitar('ninguem@exemplo.com');
    await unitOfWork.usuarios.atualizarStatus(
      usuarioId,
      StatusUsuario.BLOQUEADO,
    );
    await servico.solicitar('maria@exemplo.com');
    await esperarEnvio();

    expect(enviados).toHaveLength(0);
  });

  it('conta bloqueada depois do pedido não troca a senha', async () => {
    const token = await pedirToken();
    await unitOfWork.usuarios.atualizarStatus(
      usuarioId,
      StatusUsuario.BLOQUEADO,
    );

    await expect(
      servico.redefinir({ token, senha: 'senha-nova-123', requestId: 'r1' }),
    ).rejects.toBeInstanceOf(TokenRedefinicaoSenhaInvalidoError);
  });

  it('falha no envio não vira erro para quem pediu', async () => {
    servico = new RedefinicaoSenhaService(
      unitOfWork,
      passwordHasher,
      new HmacAssinadorDeRedefinicaoSenha('s'.repeat(32)),
      { enviar: () => Promise.reject(new Error('fora do ar')) },
      'https://atlas.exemplo',
    );

    await expect(
      servico.solicitar('maria@exemplo.com'),
    ).resolves.toBeUndefined();
    await esperarEnvio();
  });
});
