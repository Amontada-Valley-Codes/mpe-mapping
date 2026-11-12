import "dotenv/config";

import { PrismaPg } from "@prisma/adapter-pg";

import { Argon2PasswordHasher } from "../src/infrastructure/auth/argon2-password-hasher";
import {
  EstadoAcesso,
  Perfil,
  PrismaClient,
  StatusCadastro,
  StatusUsuario,
} from "../src/generated/prisma/client";

// Contas de teste, uma por perfil: ADMIN, GESTOR (painel completo), empresa (MPE,
// já aprovada e liberada nas oportunidades) e conta grátis (CADASTRADO, um município).
// E-mails e senhas vêm do .env (SEED_TESTE_ADMIN_*, SEED_GESTOR_*, SEED_EMPRESA_* e
// SEED_GRATIS_*). Rodar de novo atualiza a senha das contas de teste. Uso: npm run contas:teste

function env(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Variável obrigatória ausente: ${name}`);
  return value;
}

/** CNPJ fictício, com dígitos verificadores válidos. */
const CNPJ_TESTE = "11222333000181";
/** Amontada (CE), código IBGE. */
const MUNICIPIO_TESTE = { nome: "Amontada", ibge: "2300754", uf: "CE" };

async function main() {
  if (process.env.NODE_ENV === "production")
    throw new Error("Contas de teste não podem ser criadas em produção.");

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: env("DIRECT_URL") }),
  });
  const hasher = new Argon2PasswordHasher();

  const contas = [
    { prefixo: "SEED_TESTE_ADMIN", nome: "Admin de Teste", perfil: Perfil.ADMIN },
    { prefixo: "SEED_GESTOR", nome: "Gestor de Teste", perfil: Perfil.GESTOR },
    { prefixo: "SEED_EMPRESA", nome: "Empresa de Teste", perfil: Perfil.MPE },
    { prefixo: "SEED_GRATIS", nome: "Conta Grátis de Teste", perfil: Perfil.CADASTRADO },
  ];

  try {
    for (const conta of contas) {
      const email = env(`${conta.prefixo}_EMAIL`);
      const senha = env(`${conta.prefixo}_PASSWORD`);
      if (senha.length < 12)
        throw new Error(`${conta.prefixo}_PASSWORD deve ter 12 caracteres ou mais.`);

      const emailNormalizado = email.toLowerCase();
      const existente = await prisma.usuario.findUnique({
        where: { emailNormalizado },
        select: { id: true, perfil: true },
      });
      if (existente) {
        // Só mexe se for a mesma conta de teste: e-mail de outro perfil é de outra pessoa.
        if (existente.perfil !== conta.perfil)
          throw new Error(
            `${emailNormalizado} já existe com perfil ${existente.perfil}; troque o e-mail no .env.`,
          );
        await prisma.usuario.update({
          where: { id: existente.id },
          data: { senhaHash: await hasher.hash(senha), status: StatusUsuario.ATIVO },
          select: { id: true },
        });
        console.log(`${conta.perfil}: ${emailNormalizado} já existia, senha atualizada.`);
        continue;
      }

      await prisma.usuario.create({
        data: {
          nome: conta.nome,
          email,
          emailNormalizado,
          senhaHash: await hasher.hash(senha),
          perfil: conta.perfil,
          status: StatusUsuario.ATIVO,
          // A conta grátis vê um município só.
          ...(conta.perfil === Perfil.CADASTRADO && {
            codigoMunicipio: MUNICIPIO_TESTE.ibge,
          }),
          ...(conta.perfil === Perfil.MPE && {
            empresa: {
              create: {
                cnpj: CNPJ_TESTE,
                razaoSocial: "EMPRESA DE TESTE LTDA",
                nomeFantasia: "Empresa de Teste",
                situacaoCadastral: "ATIVA",
                municipio: MUNICIPIO_TESTE.nome,
                codigoMunicipio: MUNICIPIO_TESTE.ibge,
                uf: MUNICIPIO_TESTE.uf,
                statusCadastro: StatusCadastro.APROVADO,
                estadoAcesso: EstadoAcesso.LIBERADO,
                limiteDiario: 10,
              },
            },
          }),
        },
        select: { id: true },
      });
      console.log(`${conta.perfil}: ${emailNormalizado} criado.`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(
    `Falha ao criar contas de teste: ${error instanceof Error ? error.message : error}`,
  );
  process.exit(1);
});
