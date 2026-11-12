import "server-only";
import type { SessionUser } from "@/shared/types/auth";
import type {
  CategoriaChamado,
  Chamado,
  ResumoChamado,
  StatusChamado,
} from "./types";

// Modo de exemplo: chamados na memória do servidor, para a empresa abrir e o
// admin responder na mesma sessão de dev.

// Fica em globalThis: no dev, cada rota pode carregar uma cópia deste módulo.
const shared = globalThis as typeof globalThis & {
  __atlasMockTickets?: { chamados: Map<string, Chamado>; seq: number };
};
shared.__atlasMockTickets ??= { chamados: new Map(), seq: 0 };
const store = shared.__atlasMockTickets;
const chamados = store.chamados;

const now = () => new Date().toISOString();
const resumo = (c: Chamado): ResumoChamado => ({
  id: c.id,
  usuarioId: c.usuarioId,
  usuarioNome: c.usuarioNome,
  usuarioEmail: c.usuarioEmail,
  assunto: c.assunto,
  categoria: c.categoria,
  status: c.status,
  criadoEm: c.criadoEm,
  atualizadoEm: c.atualizadoEm,
});
const sorted = (list: Chamado[]) =>
  list.sort((a, b) => b.atualizadoEm.localeCompare(a.atualizadoEm)).map(resumo);

export const mockTickets = {
  open(user: SessionUser, categoria: CategoriaChamado, assunto: string, texto: string) {
    const id = `ch-${++store.seq}`;
    const t = now();
    const chamado: Chamado = {
      id,
      usuarioId: user.id,
      usuarioNome: user.nome,
      usuarioEmail: user.email,
      assunto,
      categoria,
      status: "ABERTO",
      criadoEm: t,
      atualizadoEm: t,
      mensagens: [
        { id: `${id}-1`, autorId: user.id, daEquipe: false, texto, criadoEm: t },
      ],
    };
    chamados.set(id, chamado);
    return chamado;
  },
  mine: (userId: string) =>
    sorted([...chamados.values()].filter((c) => c.usuarioId === userId)),
  all: (status?: StatusChamado) =>
    sorted([...chamados.values()].filter((c) => !status || c.status === status)),
  get(id: string, user: SessionUser) {
    const c = chamados.get(id);
    return c && (c.usuarioId === user.id || user.role === "admin") ? c : null;
  },
  reply(id: string, user: SessionUser, texto: string) {
    const c = this.get(id, user);
    if (!c) throw new Error("Chamado não encontrado.");
    const daEquipe = user.role === "admin";
    const t = now();
    c.mensagens.push({
      id: `${id}-${c.mensagens.length + 1}`,
      autorId: user.id,
      daEquipe,
      texto,
      criadoEm: t,
    });
    if (!daEquipe && c.status === "RESOLVIDO") c.status = "ABERTO";
    c.atualizadoEm = t;
    return c;
  },
  setStatus(id: string, status: StatusChamado) {
    const c = chamados.get(id);
    if (!c) throw new Error("Chamado não encontrado.");
    c.status = status;
    c.atualizadoEm = now();
    return c;
  },
};
