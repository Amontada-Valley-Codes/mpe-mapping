import "dotenv/config";

import { PrismaPg } from "@prisma/adapter-pg";

import {
  Perfil,
  PrismaClient,
  StatusUsuario,
} from "../src/generated/prisma/client";

/**
 * Torna ADMIN uma conta que já existe (criada pelo site, com a senha da
 * própria pessoa). Uso: npm run admin:promover -- pessoa@email.com
 */
async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email || !email.includes("@"))
    throw new Error("Informe o e-mail: npm run admin:promover -- pessoa@email.com");

  const connectionString = process.env.DIRECT_URL?.trim();
  if (!connectionString) throw new Error("Variável obrigatória ausente: DIRECT_URL");

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  });

  try {
    const usuario = await prisma.usuario.findUnique({
      where: { emailNormalizado: email },
      select: { id: true, perfil: true, status: true },
    });
    if (!usuario)
      throw new Error(
        `Não existe conta com ${email}. Crie a conta pelo site primeiro.`,
      );
    if (usuario.perfil === Perfil.ADMIN) {
      console.log(`${email} já é ADMIN.`);
      return;
    }

    await prisma.$transaction([
      prisma.usuario.update({
        where: { id: usuario.id },
        data: { perfil: Perfil.ADMIN, status: StatusUsuario.ATIVO },
      }),
      prisma.auditoria.create({
        data: {
          acao: "USUARIO_PROMOVIDO_ADMIN",
          entidade: "USUARIO",
          entidadeId: usuario.id,
          requestId: `script-promover-admin-${Date.now()}`,
          motivo: "Promovido a ADMIN pelo script prisma/promover-admin.ts",
          dadosAntes: { perfil: usuario.perfil, status: usuario.status },
          dadosDepois: { perfil: Perfil.ADMIN, status: StatusUsuario.ATIVO },
        },
      }),
    ]);
    console.log(`${email} agora é ADMIN (antes: ${usuario.perfil}).`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((erro: unknown) => {
  console.error(erro instanceof Error ? erro.message : erro);
  process.exit(1);
});
