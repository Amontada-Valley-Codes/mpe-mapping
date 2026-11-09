import { beforeEach, describe, expect, it } from '@jest/globals';

import { Perfil, StatusUsuario } from '../../domain/enums';
import { FakeUnitOfWork } from '../../testing/fakes/fake-unit-of-work';
import type { PasswordHasher } from '../auth/ports/password-hasher';
import { ConfirmarEmailUseCase } from './confirmar-email.use-case';
import { TokenConfirmacaoInvalidoError } from './errors/token-confirmacao-invalido.error';
import { hashDoToken } from './hash-do-token';

const passwordHasher: PasswordHasher = {
  hash: async (senha) => `hash:${senha}`,
  verify: async (hash, senha) => hash === `hash:${senha}`,
  needsRehash: async () => false,
};

const entrada = {
  nome: 'Maria Souza',
  email: 'maria@exemplo.com',
  senha: 'senha-segura-123',
  codigoMunicipio: '2301000',
  aceitaAlertas: true,
  requestId: 'req-1',
};

describe('ConfirmarEmailUseCase', () => {
  let unitOfWork: FakeUnitOfWork;
  let usuarioId: string;
  const token = 'token-de-confirmacao-123';

  // O cadastro novo já nasce ativo; a confirmação continua valendo para contas
  // PENDENTE (criadas antes da mudança ou por outro caminho).
  beforeEach(async () => {
    unitOfWork = new FakeUnitOfWork();
    const usuario = await unitOfWork.usuarios.criar({
      nome: entrada.nome,
      email: entrada.email,
      emailNormalizado: entrada.email,
      senhaHash: await passwordHasher.hash(entrada.senha),
      perfil: Perfil.CADASTRADO,
      status: StatusUsuario.PENDENTE,
      codigoMunicipio: entrada.codigoMunicipio,
    });
    usuarioId = usuario.id;
    await unitOfWork.tokensConfirmacaoEmail.criar({
      usuarioId,
      tokenHash: hashDoToken(token),
      expiraEm: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });
  });

  it('confirma o e-mail e ativa a conta', async () => {
    const confirmar = new ConfirmarEmailUseCase(unitOfWork);

    const resultado = await confirmar.execute({ token, requestId: 'req-2' });

    const usuario = await unitOfWork.usuarios.buscarPorId(usuarioId);

    expect(resultado.usuarioId).toBe(usuarioId);
    expect(usuario?.status).toBe(StatusUsuario.ATIVO);
  });

  it('não ativa a conta antes da confirmação', async () => {
    const usuario = await unitOfWork.usuarios.buscarPorId(usuarioId);

    expect(usuario?.status).toBe(StatusUsuario.PENDENTE);
  });

  it('rejeita token desconhecido', async () => {
    const confirmar = new ConfirmarEmailUseCase(unitOfWork);

    await expect(
      confirmar.execute({ token: 'token-que-nao-existe', requestId: 'req-2' }),
    ).rejects.toBeInstanceOf(TokenConfirmacaoInvalidoError);
  });

  it('rejeita token expirado', async () => {
    const daquiA25Horas = () => new Date(Date.now() + 25 * 60 * 60 * 1000);
    const confirmar = new ConfirmarEmailUseCase(unitOfWork, daquiA25Horas);

    await expect(
      confirmar.execute({ token, requestId: 'req-2' }),
    ).rejects.toBeInstanceOf(TokenConfirmacaoInvalidoError);

    const usuario = await unitOfWork.usuarios.buscarPorId(usuarioId);

    expect(usuario?.status).toBe(StatusUsuario.PENDENTE);
  });

  it('rejeita o reuso do mesmo link', async () => {
    const confirmar = new ConfirmarEmailUseCase(unitOfWork);

    await confirmar.execute({ token, requestId: 'req-2' });

    await expect(
      confirmar.execute({ token, requestId: 'req-3' }),
    ).rejects.toBeInstanceOf(TokenConfirmacaoInvalidoError);
  });

  it('não reativa uma conta bloqueada', async () => {
    await unitOfWork.usuarios.atualizarStatus(
      usuarioId,
      StatusUsuario.BLOQUEADO,
    );

    const confirmar = new ConfirmarEmailUseCase(unitOfWork);

    await expect(
      confirmar.execute({ token, requestId: 'req-2' }),
    ).rejects.toBeInstanceOf(TokenConfirmacaoInvalidoError);

    const usuario = await unitOfWork.usuarios.buscarPorId(usuarioId);

    expect(usuario?.status).toBe(StatusUsuario.BLOQUEADO);
  });

  it('audita a confirmação sem registrar o token', async () => {
    const confirmar = new ConfirmarEmailUseCase(unitOfWork);

    await confirmar.execute({ token, requestId: 'req-2' });

    const acoes = unitOfWork.auditorias.auditorias.map((item) => item.acao);

    expect(acoes).toContain('EMAIL_CONFIRMADO');
    expect(JSON.stringify(unitOfWork.auditorias.auditorias)).not.toContain(
      token,
    );
  });
});
