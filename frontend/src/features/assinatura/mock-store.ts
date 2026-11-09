import { proximaCobranca, type Periodicidade } from "./periodo";

// Modo de exemplo: assinaturas na memória do servidor de dev. Quem paga (no
// pagamento simulado) passa a ser Gestor; quem cancela continua Gestor até o
// fim do período pago. Tudo some quando o servidor reinicia.

type MockAssinatura = {
  id: string;
  usuarioId: string;
  status: "PENDENTE" | "ATIVA" | "CANCELADA";
  precoMensal: number;
  periodicidade: Periodicidade;
  ativadaEm: Date | null;
  acessoAte: Date | null;
};

// Fica em globalThis: no dev, cada rota pode carregar uma cópia deste módulo.
const shared = globalThis as typeof globalThis & {
  __atlasMockAssinaturasV2?: {
    assinaturas: Map<string, MockAssinatura>;
    seq: number;
  };
};
shared.__atlasMockAssinaturasV2 ??= { assinaturas: new Map(), seq: 0 };
const store = shared.__atlasMockAssinaturasV2;

const doUsuario = (usuarioId: string) =>
  [...store.assinaturas.values()].filter((a) => a.usuarioId === usuarioId);

export const mockAssinaturas = {
  iniciar(
    usuarioId: string,
    precoMensal: number,
    periodicidade: Periodicidade = "MENSAL",
  ) {
    const id = `mock-as-${++store.seq}`;
    store.assinaturas.set(id, {
      id,
      usuarioId,
      status: "PENDENTE",
      precoMensal,
      periodicidade,
      ativadaEm: null,
      acessoAte: null,
    });
    return id;
  },
  minha(usuarioId: string) {
    return doUsuario(usuarioId).at(-1) ?? null;
  },
  ativar(id: string, usuarioId: string, agora = new Date()) {
    const a = store.assinaturas.get(id);
    if (!a || a.usuarioId !== usuarioId)
      throw new Error("Assinatura não encontrada.");
    a.status = "ATIVA";
    a.ativadaEm = agora;
    a.acessoAte = null;
    return a;
  },
  cancelar(usuarioId: string, agora = new Date()) {
    const a = doUsuario(usuarioId).findLast((x) => x.status === "ATIVA");
    if (!a) throw new Error("Você não tem uma assinatura ativa.");
    a.status = "CANCELADA";
    a.acessoAte = a.ativadaEm
      ? proximaCobranca(a.ativadaEm, agora, a.periodicidade)
      : agora;
    return a;
  },
  /** Conta de exemplo que assinou (e, se cancelou, ainda está no período pago). */
  virouGestor(usuarioId: string, agora = new Date()) {
    return doUsuario(usuarioId).some(
      (a) =>
        a.status === "ATIVA" ||
        (a.status === "CANCELADA" && !!a.acessoAte && a.acessoAte > agora),
    );
  },
};
