import "dotenv/config";

import { PrismaPg } from "@prisma/adapter-pg";

import { Argon2PasswordHasher } from "../src/infrastructure/auth/argon2-password-hasher";
import {
  Perfil,
  PrismaClient,
  StatusUsuario,
} from "../src/generated/prisma/client";

function getRequiredEnv(name: string): string {
  const value = process.env[name]?.trim();

  if (!value) {
    throw new Error(`Variável obrigatória ausente: ${name}`);
  }

  return value;
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

async function main() {
  const adminName = getRequiredEnv("SEED_ADMIN_NAME");
  const adminEmail = getRequiredEnv("SEED_ADMIN_EMAIL");
  const adminPassword = getRequiredEnv("SEED_ADMIN_PASSWORD");

  const emailNormalizado = normalizeEmail(adminEmail);

  if (!emailNormalizado.includes("@")) {
    throw new Error("SEED_ADMIN_EMAIL inválido.");
  }

  if (adminPassword.length < 12) {
    throw new Error(
      "SEED_ADMIN_PASSWORD deve possuir pelo menos 12 caracteres.",
    );
  }

  const connectionString = getRequiredEnv("DIRECT_URL");

  const adapter = new PrismaPg({
    connectionString,
  });

  const prisma = new PrismaClient({
    adapter,
  });

  try {
    const usuarioComEmail = await prisma.usuario.findUnique({
      where: {
        emailNormalizado,
      },
      select: {
        id: true,
        perfil: true,
      },
    });

    // Cria o ADMIN do .env mesmo que já exista outro ADMIN. Se o e-mail já
    // tem conta, não mexe nela (para promover, use npm run admin:promover).
    if (usuarioComEmail) {
      if (usuarioComEmail.perfil === Perfil.ADMIN) {
        console.log("Seed finalizado: este e-mail já é ADMIN.");
        return;
      }
      throw new Error(
        "Este e-mail já tem conta com outro perfil. Para torná-la ADMIN, use: npm run admin:promover -- " +
          emailNormalizado,
      );
    }

    // Mesmo hasher do login: um hash de outro algoritmo nunca seria aceito em /auth/login.
    const senhaHash = await new Argon2PasswordHasher().hash(adminPassword);

    await prisma.usuario.create({
      data: {
        nome: adminName.trim(),
        email: adminEmail.trim(),
        emailNormalizado,
        senhaHash,

        perfil: Perfil.ADMIN,
        status: StatusUsuario.ATIVO,

        primeiroAcessoPendente: true,
      },
      select: {
        id: true,
      },
    });

    console.log("Seed finalizado: ADMIN criado com sucesso.");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  const message =
    error instanceof Error ? error.message : "Erro desconhecido no seed.";

  console.error(`Falha ao executar seed: ${message}`);
  process.exit(1);
});