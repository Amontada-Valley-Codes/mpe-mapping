const CAMPOS_PROIBIDOS = new Set([
  'senha',
  'password',
  'senhaHash',
  'passwordHash',

  'token',
  'accessToken',
  'refreshToken',
  'refreshTokenHash',

  'cpf',

  'storageKey',
  'signedUrl',
  'urlAssinada',

  'ocr',
  'ocrBruto',
  'textoOcr',
  'textoOcrBruto',

  'apiKey',
  'databaseUrl',
  'DATABASE_URL',

  'providerResponse',
  'respostaProvider',
  'respostaBruta',
]);

function normalizarChave(
  chave: string,
): string {
  return chave
    .replace(/[_\-\s]/g, '')
    .toLowerCase();
}

const CAMPOS_PROIBIDOS_NORMALIZADOS =
  new Set(
    [...CAMPOS_PROIBIDOS].map(
      normalizarChave,
    ),
  );

function chaveEhProibida(
  chave: string,
): boolean {
  return CAMPOS_PROIBIDOS_NORMALIZADOS.has(
    normalizarChave(chave),
  );
}

function sanitizarValor(
  valor: unknown,
): unknown {
  if (Array.isArray(valor)) {
    return valor.map(sanitizarValor);
  }

  if (
    valor !== null &&
    typeof valor === 'object'
  ) {
    const resultado: Record<
      string,
      unknown
    > = {};

    for (const [chave, conteudo] of Object.entries(
      valor,
    )) {
      if (chaveEhProibida(chave)) {
        continue;
      }

      resultado[chave] =
        sanitizarValor(conteudo);
    }

    return resultado;
  }

  return valor;
}

export function sanitizarAuditPayload(
  payload:
    | Record<string, unknown>
    | null
    | undefined,
): Record<string, unknown> | null {
  if (!payload) {
    return null;
  }

  return sanitizarValor(
    payload,
  ) as Record<string, unknown>;
}