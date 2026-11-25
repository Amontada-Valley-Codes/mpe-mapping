import { z } from 'zod';

const UNSUBSCRIBE_SECRET_DEV = 'dev-unsubscribe-secret-change-this-12345';
const JWT_SECRET_DEV = 'dev-jwt-secret-change-this-123456789';
const COOKIE_SECRET_DEV = 'dev-cookie-secret-change-this-123456789';

export const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),

  PORT: z.coerce.number().int().positive().default(3001),

  // Endereço de escuta. Sem ele: 127.0.0.1 em produção (só o nginx alcança o
  // backend) e 0.0.0.0 fora dela. Ver hostDeEscuta.
  HOST: z.string().min(1).optional(),

  DATABASE_URL: z.string().min(1).optional(),

  FRONTEND_ORIGINS: z
    .string()
    .default('http://localhost:3000')
    .transform((value) =>
      value.split(',').map((origin) => new URL(origin.trim()).origin),
    ),

  // Os padrões de desenvolvimento valem só fora de produção (ver loadEnv).
  JWT_SECRET: z.string().min(32).default(JWT_SECRET_DEV),

  // Assina os links de descadastro. O padrão só vale fora de produção.
  UNSUBSCRIBE_SECRET: z
    .string()
    .min(32)
    .default(UNSUBSCRIBE_SECRET_DEV),

  COOKIE_SECRET: z.string().min(32).default(COOKIE_SECRET_DEV),

  COOKIE_SAME_SITE: z
    .enum(["lax", "strict", "none"])
    .default("lax"),

  SUPABASE_URL: z.string().url().optional(),

  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),

  STORAGE_BUCKET_PRIVATE: z.string().min(1).default('private'),

  DOCUMENTO_PDF_MAX_PAGES: z.coerce
    .number()
    .int()
    .positive()
    .default(100),

  DOCUMENT_SIGNED_URL_EXPIRES_IN_SECONDS: z.coerce
    .number()
    .int()
    .positive()
    .default(120),

  DOCUMENTO_OCR_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .positive()
    .default(60000),

  DOCUMENTO_OCR_MAX_TENTATIVAS: z.coerce
    .number()
    .int()
    .positive()
    .default(3),

  CONFERENCIA_CONFIANCA_MINIMA: z.coerce
    .number()
    .min(0)
    .max(1)
    .default(0.7),

  CONFERENCIA_CONFIANCA_ALTA: z.coerce
    .number()
    .min(0)
    .max(1)
    .default(0.9),

  CLOUDINARY_CLOUD_NAME: z.string().min(1).optional(),

  CLOUDINARY_API_KEY: z.string().min(1).optional(),

  CLOUDINARY_API_SECRET: z.string().min(1).optional(),

  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace'])
    .default('info'),

  // Fila de processamento de documentos (BullMQ). Sem ela o upload continua
  // funcionando e o documento fica pendente até a fila voltar.
  REDIS_URL: z.string().url().optional(),

  // Quantos documentos o worker processa ao mesmo tempo. OCR e renderização
  // de PDF usam bastante memória, por isso o teto é baixo.
  DOCUMENTOS_WORKER_CONCURRENCY: z.coerce
    .number()
    .int()
    .min(1)
    .max(8)
    .default(2),

  OPEN_CNPJ_API_URL: z.string().url().min(1).optional(),

  // true: consulta de CNPJ falsa ("Empresa Teste LTDA") para testar o cadastro,
  // inclusive no deploy. Desligue quando empresas reais forem se cadastrar.
  OPEN_CNPJ_FAKE: z
    .enum(['true', 'false'])
    .default('false')
    .transform((valor) => valor === 'true'),

  // E-mail transacional (Brevo). Opcionais: sem elas o app sobe e só o envio falha.
  BREVO_API_KEY: z.string().min(1).optional(),

  // Remetente, ex.: "Atlas <alertas@seudominio.com.br>" (remetente verificado no Brevo).
  EMAIL_FROM: z.string().min(1).optional(),

  // Pagamentos (Stripe). Sem a chave, fora de produção, o pagamento é simulado.
  STRIPE_SECRET_KEY: z
    .string()
    .regex(/^(sk|rk)_(test|live)_/, 'precisa começar com sk_test_ ou sk_live_')
    .optional(),

  // Segredo do webhook (stripe listen em dev, o endpoint do painel em produção).
  STRIPE_WEBHOOK_SECRET: z
    .string()
    .startsWith('whsec_', 'precisa começar com whsec_ (não é a chave da API)')
    .optional(),

  // Mantém o acesso enquanto o Stripe ainda tenta cobrar uma renovação recusada.
  ACCESS_GRACE_PAST_DUE: z
    .enum(['true', 'false'])
    .default('false')
    .transform((valor) => valor === 'true'),

  GOOGLE_MAPS_API_KEY: z
    .string()
    .min(1)
    .optional(),

  MPE_MAPPING_API_URL: z
    .string()
    .url(),

  MPE_MAPPING_API_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .positive()
    .default(60000),

  // Por quanto tempo guardar cada resposta do serviço de dados (0 desliga).
  MPE_MAPPING_CACHE_TTL_MS: z.coerce
    .number()
    .int()
    .min(0)
    .default(600000),

  // Quantas consultas ao serviço de dados podem sair ao mesmo tempo.
  MPE_MAPPING_MAX_CONCURRENCY: z.coerce
    .number()
    .int()
    .positive()
    .default(3),
});

export type Env = z.infer<typeof envSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = envSchema.safeParse(source);

  if (!result.success) {
    const errors = result.error.issues.map((issue) => {
      const field = issue.path.join('.') || 'desconhecido';

      return `${field}: ${issue.message}`;
    });

    throw new Error(
      `Variáveis de ambiente inválidas:\n- ${errors.join('\n- ')}`,
    );
  }

  if (
    result.data.NODE_ENV === 'production' &&
    result.data.UNSUBSCRIBE_SECRET === UNSUBSCRIBE_SECRET_DEV
  ) {
    throw new Error(
      'Variáveis de ambiente inválidas:\n- UNSUBSCRIBE_SECRET: obrigatória em produção.',
    );
  }

  // A chave decide o ambiente: produção só cobra de verdade, o resto só testa.
  const chave = result.data.STRIPE_SECRET_KEY;
  if (chave && chave.includes('_live_') !== (result.data.NODE_ENV === 'production')) {
    throw new Error(
      result.data.NODE_ENV === 'production'
        ? 'Variáveis de ambiente inválidas:\n- STRIPE_SECRET_KEY: em produção use a chave sk_live_ (ou rk_live_).'
        : 'Variáveis de ambiente inválidas:\n- STRIPE_SECRET_KEY: fora de produção use só a chave de teste sk_test_.',
    );
  }

  // Em produção os segredos precisam vir do ambiente: nada de cair no padrão de
  // desenvolvimento, que está no código-fonte e qualquer um conhece.
  if (result.data.NODE_ENV === 'production') {
    const sem = (
      [
        ['JWT_SECRET', JWT_SECRET_DEV],
        ['COOKIE_SECRET', COOKIE_SECRET_DEV],
      ] as const
    ).filter(
      ([nome, padrao]) => !source[nome]?.trim() || result.data[nome] === padrao,
    );

    if (sem.length > 0) {
      throw new Error(
        `Variáveis de ambiente inválidas:\n- ${sem
          .map(([nome]) => `${nome}: obrigatória em produção.`)
          .join('\n- ')}`,
      );
    }
  }

  return Object.freeze(result.data);
}
