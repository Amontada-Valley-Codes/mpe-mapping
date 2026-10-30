import "dotenv/config";

import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "../src/generated/prisma/client";

/**
 * Lista os documentos cujo processamento falhou, para diagnóstico.
 * Mostra só identificadores e o código da falha (nunca o conteúdo do documento).
 *
 * Uso:
 *   npm run documentos:falhas                   falhas que não serão mais repetidas
 *   npm run documentos:falhas -- --todas        inclui as que ainda serão repetidas
 *   npm run documentos:falhas -- --limite=100
 */
async function main() {
  const todas = process.argv.includes("--todas");
  const argLimite = process.argv.find((arg) => arg.startsWith("--limite="));
  const limite = argLimite ? Number(argLimite.split("=")[1]) : 50;

  if (!Number.isInteger(limite) || limite < 1 || limite > 500)
    throw new Error("--limite deve ser um inteiro entre 1 e 500.");

  const connectionString = process.env.DIRECT_URL?.trim();
  if (!connectionString) throw new Error("Variável obrigatória ausente: DIRECT_URL");

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  });

  try {
    const falhas = await prisma.processamentoDocumento.findMany({
      where: {
        tipoFalha: { not: null },
        ...(todas ? {} : { concluidoEm: { not: null } }),
      },
      orderBy: { atualizadoEm: "desc" },
      take: limite,
      select: {
        documentoId: true,
        versao: true,
        jobId: true,
        tentativas: true,
        tipoFalha: true,
        erroCodigo: true,
        atualizadoEm: true,
        documento: { select: { status: true, tipo: true, empresaId: true } },
      },
    });

    if (falhas.length === 0) {
      console.log("Nenhuma falha de processamento encontrada.");
      return;
    }

    console.table(
      falhas.map((falha) => ({
        quando: falha.atualizadoEm.toISOString(),
        documentoId: falha.documentoId,
        versao: falha.versao,
        tipo: falha.documento.tipo,
        status: falha.documento.status,
        falha: falha.tipoFalha,
        codigo: falha.erroCodigo,
        tentativas: falha.tentativas,
        jobId: falha.jobId,
      })),
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((erro: unknown) => {
  console.error(erro instanceof Error ? erro.message : erro);
  process.exit(1);
});
