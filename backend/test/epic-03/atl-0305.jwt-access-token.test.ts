import { jest } from '@jest/globals';
import { JwtAccessTokenService } from '../../src/infrastructure/auth/jwt-access-token.service';
import { JwtAccessTokenVerifier } from '../../src/infrastructure/auth/jwt-access-token-verifier';
import { Perfil } from '../../src/domain/enums';

describe('JwtAccessTokenService - ATL-0305', () => {
  let service: JwtAccessTokenService;

  const jwtSecret = 'test-jwt-secret-123456789';
  const jwtIssuer = 'test-api';
  const jwtAudience = 'test-client';

  const getJose = async () => {
    return import('jose');
  };

  beforeEach(() => {
    service = new JwtAccessTokenService();
    process.env.JWT_SECRET = jwtSecret;
    process.env.JWT_ISSUER = jwtIssuer;
    process.env.JWT_AUDIENCE = jwtAudience;
  });

  afterEach(() => {
    delete process.env.JWT_SECRET;
    delete process.env.JWT_ISSUER;
    delete process.env.JWT_AUDIENCE;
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

    expect(payload.exp).toBeGreaterThanOrEqual(
      agora + 15 * 60 - 1,
    );

    expect(payload.exp).toBeLessThanOrEqual(
      agora + 15 * 60 + 1,
    );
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

    const wrongSecret = new TextEncoder().encode(
      'wrong-jwt-secret-123456789',
    );

    await expect(
      jwtVerify(token, wrongSecret),
    ).rejects.toThrow();
  });

  it('deve rejeitar um JWT expirado', async () => {
    const { SignJWT, jwtVerify } = await getJose();

    const secretKey = new TextEncoder().encode(jwtSecret);

    const agora = Math.floor(Date.now() / 1000);

    const tokenExpirado = await new SignJWT({
      perfil: Perfil.MPE,
      sid: 'sessao_01',
    })
      .setProtectedHeader({
        alg: 'HS256',
        typ: 'JWT',
      })
      .setSubject('usr_01')
      .setIssuer(jwtIssuer)
      .setIssuedAt(agora - 120)
      .setExpirationTime(agora - 60)
      .sign(secretKey);

    await expect(
      jwtVerify(tokenExpirado, secretKey),
    ).rejects.toThrow();
  });

  it('deve rejeitar um JWT com assinatura adulterada', async () => {
    const { SignJWT } = await getJose();

    const secretKey = new TextEncoder().encode(jwtSecret);

    const token = await new SignJWT({
      perfil: Perfil.MPE,
      sid: 'sessao_01',
    })
      .setProtectedHeader({
        alg: 'HS256',
        typ: 'JWT',
      })
      .setSubject('usr_01')
      .setIssuedAt()
      .setExpirationTime('15m')
      .sign(secretKey);

    const partes = token.split('.');

    expect(partes).toHaveLength(3);

    const assinaturaAdulterada =
      partes[2].slice(0, -1) +
      (partes[2].slice(-1) === 'A' ? 'B' : 'A');

    const tokenAdulterado = [
      partes[0],
      partes[1],
      assinaturaAdulterada,
    ].join('.');

    const verifier = new JwtAccessTokenVerifier();

    await expect(
      verifier.verificar(tokenAdulterado),
    ).rejects.toThrow();
  });

  it('deve rejeitar um JWT com issuer incorreto', async () => {
    const { SignJWT } = await getJose();

    const secretKey = new TextEncoder().encode(jwtSecret);

    const token = await new SignJWT({
      perfil: Perfil.MPE,
      sid: 'sessao_01',
    })
      .setProtectedHeader({
        alg: 'HS256',
        typ: 'JWT',
      })
      .setSubject('usr_01')
      .setIssuer('issuer-incorreto')
      .setIssuedAt()
      .setExpirationTime('15m')
      .sign(secretKey);

    const verifier = new JwtAccessTokenVerifier();

    await expect(
      verifier.verificar(token),
    ).rejects.toThrow();
  });

  it('deve rejeitar um JWT com audience incorreta', async () => {
    const { SignJWT } = await getJose();

    const secretKey = new TextEncoder().encode(jwtSecret);

    const token = await new SignJWT({
      perfil: Perfil.MPE,
      sid: 'sessao_01',
    })
      .setProtectedHeader({
        alg: 'HS256',
        typ: 'JWT',
      })
      .setSubject('usr_01')
      .setIssuer(jwtIssuer)
      .setAudience('audience-incorreta')
      .setIssuedAt()
      .setExpirationTime('15m')
      .sign(secretKey);

    const verifier = new JwtAccessTokenVerifier();

    await expect(verifier.verificar(token)).rejects.toThrow();
  });

  it('deve rejeitar um JWT com algoritmo não permitido', async () => {
    const { SignJWT } = await getJose();

    const secretKey = new TextEncoder().encode(jwtSecret);

    const token = await new SignJWT({
      perfil: Perfil.MPE,
      sid: 'sessao_01',
    })
      .setProtectedHeader({
        alg: 'HS384',
        typ: 'JWT',
      })
      .setSubject('usr_01')
      .setIssuer(jwtIssuer)
      .setAudience(jwtAudience)
      .setIssuedAt()
      .setExpirationTime('15m')
      .sign(secretKey);

    const verifier = new JwtAccessTokenVerifier();

    await expect(verifier.verificar(token)).rejects.toThrow();
  });

  it('deve rejeitar um JWT sem o claim sub', async () => {
    const { SignJWT } = await getJose();

    const secretKey = new TextEncoder().encode(jwtSecret);

    const token = await new SignJWT({
      perfil: Perfil.MPE,
      sid: 'sessao_01',
    })
      .setProtectedHeader({
        alg: 'HS256',
        typ: 'JWT',
      })
      .setIssuer(jwtIssuer)
      .setAudience(jwtAudience)
      .setIssuedAt()
      .setExpirationTime('15m')
      .sign(secretKey);

    const verifier = new JwtAccessTokenVerifier();

    await expect(verifier.verificar(token)).rejects.toThrow(
      'Token sem usuário válido.',
    );
  });

  it('deve rejeitar um JWT sem o claim sid', async () => {
    const { SignJWT } = await getJose();

    const secretKey = new TextEncoder().encode(jwtSecret);

    const token = await new SignJWT({
      perfil: Perfil.MPE,
    })
      .setProtectedHeader({
        alg: 'HS256',
        typ: 'JWT',
      })
      .setSubject('usr_01')
      .setIssuer(jwtIssuer)
      .setAudience(jwtAudience)
      .setIssuedAt()
      .setExpirationTime('15m')
      .sign(secretKey);

    const verifier = new JwtAccessTokenVerifier();

    await expect(verifier.verificar(token)).rejects.toThrow(
      'Token sem sessão válida.',
    );
  });
});