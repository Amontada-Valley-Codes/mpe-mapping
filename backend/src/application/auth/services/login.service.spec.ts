import { jest } from '@jest/globals';
import { LoginService } from './login.service';
import { InvalidCredentialsError } from '../../../domain/errors/invalid-credentials.error';
import { Perfil, StatusUsuario } from '../../../domain/enums';
import { FakeUnitOfWork } from '../../../testing/fakes/fake-unit-of-work';
import { EmailNaoConfirmadoError } from '../../cadastro-leve/errors/email-nao-confirmado.error';

describe('LoginService', () => {
  let unitOfWork: FakeUnitOfWork;

  const passwordHasher = {
    hash: jest.fn<(senha: string) => Promise<string>>(),
    verify: jest.fn<(hash: string, senha: string) => Promise<boolean>>(),
    needsRehash: jest.fn<(hash: string) => Promise<boolean>>(),
  };

  const refreshTokenGenerator = {
    gerar: jest.fn<() => string>(),
  };

  const accessTokenService = {
    gerar:
      jest.fn<
        (input: { sub: string; perfil: Perfil; sid: string }) => Promise<string>
      >(),
  };

  beforeEach(() => {
    jest.clearAllMocks();

    unitOfWork = new FakeUnitOfWork();

    passwordHasher.hash.mockResolvedValue('hash-teste');

    passwordHasher.verify.mockResolvedValue(true);

    refreshTokenGenerator.gerar.mockReturnValue('refresh-token-teste');

    accessTokenService.gerar.mockResolvedValue('access-token-teste');
  });

  function criarService() {
    return new LoginService(
      unitOfWork,
      passwordHasher,
      refreshTokenGenerator,
      accessTokenService,
    );
  }

  async function criarUsuario(
    status: StatusUsuario,
    perfil: Perfil = Perfil.MPE,
  ) {
    return unitOfWork.usuarios.criar({
      nome: 'Usuário Teste',
      email: 'teste@atlas.test',
      emailNormalizado: 'teste@atlas.test',
      perfil,
      status,
      primeiroAcessoPendente: false,
      senhaHash: 'hash-teste',
    });
  }

  it('permite login de usuário ATIVO', async () => {
    const usuario = await criarUsuario(StatusUsuario.ATIVO);

    const service = criarService();

    const resultado = await service.executar({
      email: usuario.email,
      senha: 'senha-teste',
    });

    const sessao = unitOfWork.sessoes.sessoes[0];

    expect(resultado.usuario.id).toBe(usuario.id);

    expect(resultado.usuario.perfil).toBe(Perfil.MPE);

    expect(resultado.usuario.status).toBe(StatusUsuario.ATIVO);

    expect(resultado.accessToken).toBe('access-token-teste');

    expect(resultado.refreshToken).toBe('refresh-token-teste');

    expect(passwordHasher.verify).toHaveBeenCalledWith(
      'hash-teste',
      'senha-teste',
    );

    expect(refreshTokenGenerator.gerar).toHaveBeenCalledTimes(1);

    expect(accessTokenService.gerar).toHaveBeenCalledWith({
      sub: usuario.id,
      perfil: Perfil.MPE,
      sid: sessao.id,
    });

    expect(unitOfWork.sessoes.sessoes).toHaveLength(1);
  });

  it('nega login de usuário INATIVO', async () => {
    const usuario = await criarUsuario(StatusUsuario.INATIVO);

    const service = criarService();

    await expect(
      service.executar({
        email: usuario.email,
        senha: 'senha-teste',
      }),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);

    expect(unitOfWork.sessoes.sessoes).toHaveLength(0);

    expect(refreshTokenGenerator.gerar).not.toHaveBeenCalled();

    expect(accessTokenService.gerar).not.toHaveBeenCalled();
  });

  it('nega login de usuário BLOQUEADO', async () => {
    const usuario = await criarUsuario(StatusUsuario.BLOQUEADO);

    const service = criarService();

    await expect(
      service.executar({
        email: usuario.email,
        senha: 'senha-teste',
      }),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);

    expect(unitOfWork.sessoes.sessoes).toHaveLength(0);

    expect(refreshTokenGenerator.gerar).not.toHaveBeenCalled();

    expect(accessTokenService.gerar).not.toHaveBeenCalled();
  });

  it('nega login quando a senha está incorreta', async () => {
    const usuario = await criarUsuario(StatusUsuario.ATIVO);

    passwordHasher.verify.mockResolvedValue(false);

    const service = criarService();

    await expect(
      service.executar({
        email: usuario.email,
        senha: 'senha-incorreta',
      }),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);

    expect(passwordHasher.verify).toHaveBeenCalledWith(
      'hash-teste',
      'senha-incorreta',
    );

    expect(unitOfWork.sessoes.sessoes).toHaveLength(0);

    expect(refreshTokenGenerator.gerar).not.toHaveBeenCalled();

    expect(accessTokenService.gerar).not.toHaveBeenCalled();
  });

  it('nega login quando o usuário não existe', async () => {
    const service = criarService();

    await expect(
      service.executar({
        email: 'naoexiste@atlas.test',
        senha: 'senha-teste',
      }),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);

    expect(passwordHasher.verify).toHaveBeenCalled();

    expect(unitOfWork.sessoes.sessoes).toHaveLength(0);

    expect(refreshTokenGenerator.gerar).not.toHaveBeenCalled();

    expect(accessTokenService.gerar).not.toHaveBeenCalled();
  });

  it('normaliza o e-mail antes de buscar o usuário', async () => {
    const usuario = await criarUsuario(StatusUsuario.ATIVO);

    const service = criarService();

    const resultado = await service.executar({
      email: '  TESTE@ATLAS.TEST  ',
      senha: 'senha-teste',
    });

    expect(resultado.usuario.id).toBe(usuario.id);

    expect(passwordHasher.verify).toHaveBeenCalledWith(
      'hash-teste',
      'senha-teste',
    );

    expect(unitOfWork.sessoes.sessoes).toHaveLength(1);
  });

  it('preserva o perfil do usuário no access token', async () => {
    const usuario = await criarUsuario(StatusUsuario.ATIVO, Perfil.GESTOR);

    const service = criarService();

    await service.executar({
      email: usuario.email,
      senha: 'senha-teste',
    });

    const sessao = unitOfWork.sessoes.sessoes[0];

    expect(accessTokenService.gerar).toHaveBeenCalledWith({
      sub: usuario.id,
      perfil: Perfil.GESTOR,
      sid: sessao.id,
    });
  });

  it('não cria sessão quando as credenciais são inválidas', async () => {
    const usuario = await criarUsuario(StatusUsuario.ATIVO);

    passwordHasher.verify.mockResolvedValue(false);

    const service = criarService();

    await expect(
      service.executar({
        email: usuario.email,
        senha: 'senha-errada',
      }),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);

    expect(unitOfWork.sessoes.sessoes).toHaveLength(0);
  });

  it('não gera access token quando as credenciais são inválidas', async () => {
    const usuario = await criarUsuario(StatusUsuario.ATIVO);

    passwordHasher.verify.mockResolvedValue(false);

    const service = criarService();

    await expect(
      service.executar({
        email: usuario.email,
        senha: 'senha-errada',
      }),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);

    expect(accessTokenService.gerar).not.toHaveBeenCalled();
  });

  it('não gera refresh token quando as credenciais são inválidas', async () => {
    const usuario = await criarUsuario(StatusUsuario.ATIVO);

    passwordHasher.verify.mockResolvedValue(false);

    const service = criarService();

    await expect(
      service.executar({
        email: usuario.email,
        senha: 'senha-errada',
      }),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);

    expect(refreshTokenGenerator.gerar).not.toHaveBeenCalled();
  });

  it('conta grátis com e-mail não confirmado recebe aviso, sem sessão', async () => {
    const usuario = await criarUsuario(
      StatusUsuario.PENDENTE,
      Perfil.CADASTRADO,
    );

    await expect(
      criarService().executar({ email: usuario.email, senha: 'senha-teste' }),
    ).rejects.toBeInstanceOf(EmailNaoConfirmadoError);

    expect(unitOfWork.sessoes.sessoes).toHaveLength(0);
  });

  it('conta grátis confirmada entra normalmente', async () => {
    const usuario = await criarUsuario(StatusUsuario.ATIVO, Perfil.CADASTRADO);

    const resultado = await criarService().executar({
      email: usuario.email,
      senha: 'senha-teste',
    });

    expect(resultado.usuario.perfil).toBe(Perfil.CADASTRADO);
  });

  it('senha errada em conta pendente não revela que falta confirmar', async () => {
    const usuario = await criarUsuario(
      StatusUsuario.PENDENTE,
      Perfil.CADASTRADO,
    );
    passwordHasher.verify.mockResolvedValueOnce(false);

    await expect(
      criarService().executar({ email: usuario.email, senha: 'errada' }),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);
  });
});
