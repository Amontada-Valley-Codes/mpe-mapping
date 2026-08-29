import { z } from "zod";

export const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().int().positive().default(3001),
  DATABASE_URL: z.string().min(1),
  FRONTEND_ORIGINS: z
    .string()
    .min(1)
    .transform((value) =>
      value.split(",").map((origin) => new URL(origin.trim()).origin),
    ),
  JWT_SECRET: z.string().min(32),
  COOKIE_SECRET: z.string().min(32),
  COOKIE_SAME_SITE: z.enum(["lax", "none"]).default("lax"),
  SUPABASE_URL: z.string().url(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  STORAGE_BUCKET_PRIVATE: z.string().min(1),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace"])
    .default("info"),
  REDIS_URL: z.string().url().optional(),
  GOOGLE_MAPS_API_KEY: z.string().min(1).optional(),
});

export type Env = z.infer<typeof envSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = envSchema.safeParse(source);

  if (!result.success) {
    const fields = result.error.issues
      .map((issue) => issue.path.join("."))
      .filter(Boolean);

    throw new Error(
      "Variáveis inválidas: " + [...new Set(fields)].join(", "),
    );
  }

    return Object.freeze(result.data);
}