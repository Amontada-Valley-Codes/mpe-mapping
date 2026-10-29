import { describe, expect, it, beforeAll, afterAll } from '@jest/globals';
import { createTestApp, closeTestApp } from '../helpers/create-test-app';

describe('ATL-0311 — CSRF protection', () => {
  let app: Awaited<ReturnType<typeof createTestApp>>;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await closeTestApp(app);
  });

  async function gerarCsrf() {
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/auth/csrf',
    });

    expect(response.statusCode).toBe(200);

    const body = response.json();

    const setCookie = response.headers['set-cookie'];

    expect(setCookie).toBeDefined();

    const csrfCookie = Array.isArray(setCookie) ? setCookie[0] : setCookie;

    const cookie = csrfCookie?.split(';')[0];

    expect(cookie).toBeDefined();

    return {
      token: body.data.csrfToken,
      cookie,
    };
  }

  it('deve gerar um token CSRF', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/auth/csrf',
    });

    expect(response.statusCode).toBe(200);

    const body = response.json();

    expect(body.data.csrfToken).toEqual(expect.any(String));
    expect(body.data.csrfToken.length).toBeGreaterThan(0);
  });

  it('deve aceitar POST com token CSRF válido', async () => {
    const csrf = await gerarCsrf();

    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/logout',
      headers: {
        origin: 'http://localhost:3000',
        cookie: csrf.cookie,
        'x-csrf-token': csrf.token,
      },
    });

    expect(response.statusCode).not.toBe(403);
  });

  it('deve rejeitar POST sem token CSRF', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/logout',
    });

    expect(response.statusCode).toBe(403);
  });

  it('deve rejeitar POST com token CSRF incorreto', async () => {
    const csrf = await gerarCsrf();

    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/logout',
      headers: {
        cookie: csrf.cookie,
        'x-csrf-token': 'token-csrf-invalido',
      },
    });

    expect(response.statusCode).toBe(403);
  });

  it('deve rejeitar token CSRF de outra sessão', async () => {
    const primeiraSessao = await gerarCsrf();
    const segundaSessao = await gerarCsrf();

    expect(primeiraSessao.token).not.toBe(segundaSessao.token);

    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/logout',
      headers: {
        cookie: primeiraSessao.cookie,
        'x-csrf-token': segundaSessao.token,
      },
    });

    expect(response.statusCode).toBe(403);
  });

  it('deve permitir GET sem token CSRF', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/auth/csrf',
    });

    expect(response.statusCode).toBe(200);
  });

  it('deve permitir PATCH quando o token CSRF é válido', async () => {
    const csrf = await gerarCsrf();

    const response = await app.inject({
      method: 'PATCH',
      url: '/api/v1/auth/test-csrf',
      headers: {
        origin: 'http://localhost:3000',
        cookie: csrf.cookie,
        'x-csrf-token': csrf.token,
      },
    });

    expect(response.statusCode).not.toBe(403);
  });

  it('deve permitir DELETE quando o token CSRF é válido', async () => {
    const csrf = await gerarCsrf();

    const response = await app.inject({
      method: 'DELETE',
      url: '/api/v1/auth/test-csrf',
      headers: {
        origin: 'http://localhost:3000',
        cookie: csrf.cookie,
        'x-csrf-token': csrf.token,
      },
    });

    expect(response.statusCode).not.toBe(403);
  });

  it('deve rejeitar Origin falsa', async () => {
    const csrf = await gerarCsrf();

    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/logout',
      headers: {
        origin: 'https://origem-falsa.example.com',
        cookie: csrf.cookie,
        'x-csrf-token': csrf.token,
      },
    });

    expect(response.statusCode).toBe(403);
  });

  it('deve rejeitar subdomínio semelhante', async () => {
    const csrf = await gerarCsrf();

    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/logout',
      headers: {
        origin: 'https://localhost:3000.evil.com',
        cookie: csrf.cookie,
        'x-csrf-token': csrf.token,
      },
    });

    expect(response.statusCode).toBe(403);
  });

  it('deve rejeitar Origin ausente em requisição mutável', async () => {
    const csrf = await gerarCsrf();

    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/logout',
      headers: {
        cookie: csrf.cookie,
        'x-csrf-token': csrf.token,
      },
    });

    expect(response.statusCode).toBe(403);
  });

  it('deve aceitar preflight CORS', async () => {
    const response = await app.inject({
      method: 'OPTIONS',
      url: '/api/v1/auth/logout',
      headers: {
        origin: 'http://localhost:3000',
        'access-control-request-method': 'POST',
        'access-control-request-headers': 'content-type,x-csrf-token',
      },
    });

    expect(response.statusCode).toBe(204);
  });

  it('deve responder 401 (e não 500) ao renovar sem refresh token', async () => {
    const csrf = await gerarCsrf();

    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/refresh',
      headers: {
        origin: 'http://localhost:3000',
        cookie: csrf.cookie,
        'x-csrf-token': csrf.token,
      },
    });

    expect(response.statusCode).toBe(401);
    expect(response.json().error.code).toBe('SESSAO_INVALIDA');
  });
});
