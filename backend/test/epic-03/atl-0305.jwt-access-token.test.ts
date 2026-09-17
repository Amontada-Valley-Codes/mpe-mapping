import { jest } from '@jest/globals';
import { JwtAccessTokenService } from '../../src/infrastructure/auth/jwt-access-token.service';
import { Perfil } from '../../src/domain/enums';

describe('JwtAccessTokenService - ATL-0305', () => {
  let service: JwtAccessTokenService;

  const jwtSecret = 'test-jwt-secret-123456789';

  const getJose = async () => {
    return import('jose');
  };

  beforeEach(() => {
    service = new JwtAccessTokenService();

    process.env.JWT_SECRET = jwtSecret;
  });

  afterEach(() => {
    delete process.env.JWT_SECRET;

    jest.restoreAllMocks();
  });

  it('deve gerar um JWT válido', async () => {
    const token = await service.gerar({
      sub: 'usr_01',
      perfil: Perfil.MPE,
      sid: 'sessao_01',
    });

    expect(token).toEqual(expect.any(String));

    expect(token.split('.')).toHaveLength(3);
  });

  it('deve incluir o ID do usuário no claim sub', async () => {
    const token = await service.gerar({
      sub: 'usr_01',
      perfil: Perfil.MPE,
      sid: 'sessao_01',
    });

    const { jwtVerify } = await getJose();

    const secretKey = new TextEncoder().encode(jwtSecret);

    const { payload } = await jwtVerify(token, secretKey);

    expect(payload.sub).toBe('usr_01');
  });

  it('deve incluir o perfil do usuário no payload', async () => {
    const token = await service.gerar({
      sub: 'usr_01',
      perfil: Perfil.MPE,
      sid: 'sessao_01',
    });

    const { jwtVerify } = await getJose();

    const secretKey = new TextEncoder().encode(jwtSecret);

    const { payload } = await jwtVerify(token, secretKey);

    expect(payload.perfil).toBe(Perfil.MPE);
  });

  it('deve incluir o ID da sessão no payload', async () => {
    const token = await service.gerar({
      sub: 'usr_01',
      perfil: Perfil.MPE,
      sid: 'sessao_01',
    });

    const { jwtVerify } = await getJose();

    const secretKey = new TextEncoder().encode(jwtSecret);

    const { payload } = await jwtVerify(token, secretKey);

    expect(payload.sid).toBe('sessao_01');
  });

  it('deve incluir o claim iat', async () => {
    const antes = Math.floor(Date.now() / 1000);

    const token = await service.gerar({
      sub: 'usr_01',
      perfil: Perfil.MPE,
      sid: 'sessao_01',
    });

    const depois = Math.floor(Date.now() / 1000);

    const { jwtVerify } = await getJose();

    const secretKey = new TextEncoder().encode(jwtSecret);

    const { payload } = await jwtVerify(token, secretKey);

    expect(payload.iat).toBeDefined();

    expect(payload.iat).toBeGreaterThanOrEqual(antes);

    expect(payload.iat).toBeLessThanOrEqual(depois);
  });

  it('deve expirar o token em 15 minutos', async () => {
    const agora = Math.floor(Date.now() / 1000);

    const token = await service.gerar({
      sub: 'usr_01',
      perfil: Perfil.MPE,
      sid: 'sessao_01',
    });

    const { jwtVerify } = await getJose();

    const secretKey = new TextEncoder().encode(jwtSecret);

    const { payload } = await jwtVerify(token, secretKey);

    expect(payload.exp).toBeDefined();

    expect(payload.iat).toBeDefined();

    expect(payload.exp! - payload.iat!).toBe(15 * 60);

    expect(payload.exp).toBeGreaterThanOrEqual(agora + 15 * 60 - 1);

    expect(payload.exp).toBeLessThanOrEqual(agora + 15 * 60 + 1);
  });

  it('deve usar o algoritmo HS256', async () => {
    const token = await service.gerar({
      sub: 'usr_01',
      perfil: Perfil.MPE,
      sid: 'sessao_01',
    });

    const { jwtVerify } = await getJose();

    const secretKey = new TextEncoder().encode(jwtSecret);

    const { protectedHeader } = await jwtVerify(token, secretKey);

    expect(protectedHeader.alg).toBe('HS256');

    expect(protectedHeader.typ).toBe('JWT');
  });

  it('não deve gerar token sem JWT_SECRET configurado', async () => {
    delete process.env.JWT_SECRET;

    await expect(
      service.gerar({
        sub: 'usr_01',
        perfil: Perfil.MPE,
        sid: 'sessao_01',
      }),
    ).rejects.toThrow('JWT_SECRET não configurado.');
  });

  it('deve rejeitar um token assinado com outro segredo', async () => {
    const token = await service.gerar({
      sub: 'usr_01',
      perfil: Perfil.MPE,
      sid: 'sessao_01',
    });

    const { jwtVerify } = await getJose();

    const wrongSecret = new TextEncoder().encode('wrong-jwt-secret-123456789');

    await expect(jwtVerify(token, wrongSecret)).rejects.toThrow();
  });
});
