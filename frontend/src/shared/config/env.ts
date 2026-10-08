import { z } from "zod";

const bool = z
  .enum(["true", "false"])
  .default("false")
  .transform((v) => v === "true");

const schema = z.object({
  NEXT_PUBLIC_API_URL: z.string().url(),
  NEXT_PUBLIC_USE_MOCK_AUTH: bool,
  NEXT_PUBLIC_USE_MOCK_REGISTRATION: bool,
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
});

// Cada variável é lida de forma literal: o Next só substitui NEXT_PUBLIC_* assim
const parsed = schema.parse({
  NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
  NEXT_PUBLIC_USE_MOCK_AUTH: process.env.NEXT_PUBLIC_USE_MOCK_AUTH,
  NEXT_PUBLIC_USE_MOCK_REGISTRATION:
    process.env.NEXT_PUBLIC_USE_MOCK_REGISTRATION,
  NODE_ENV: process.env.NODE_ENV,
});

export const env = {
  API_URL: parsed.NEXT_PUBLIC_API_URL,
  USE_MOCK_AUTH: parsed.NEXT_PUBLIC_USE_MOCK_AUTH,
  USE_MOCK_REGISTRATION: parsed.NEXT_PUBLIC_USE_MOCK_REGISTRATION,
  NODE_ENV: parsed.NODE_ENV,
};
