"use server";
import { z } from "zod";
import { getToken, requireRole } from "@/features/auth/server/session";
import { env } from "@/shared/config/env";
import { http } from "@/shared/lib/http";
import { csrfHeaders } from "@/features/auth/server/csrf";
import { mockTickets } from "./mock-store";
import {
  STATUS_CHAMADO,
  chamadoSchema,
  resumoSchema,
  type Chamado,
  type ResumoChamado,
  type StatusChamado,
} from "./types";

const ALL_ROLES = ["empresa", "gestor", "admin"] as const;

async function authed() {
  return { token: (await getToken()) ?? undefined };
}

const one = z.object({ data: chamadoSchema });
const many = z.object({ data: z.array(resumoSchema) });

function text(value: string, min: number, max: number, label: string) {
  const v = value.trim();
  if (v.length < min || v.length > max)
    throw new Error(`${label} precisa ter entre ${min} e ${max} caracteres.`);
  return v;
}

export async function openTicket(assunto: string, texto: string): Promise<Chamado> {
  const user = await requireRole([...ALL_ROLES]);
  const a = text(assunto, 3, 150, "O assunto");
  const t = text(texto, 3, 4000, "A mensagem");
  if (env.USE_MOCK_AUTH) return mockTickets.open(user, a, t);
  return one.parse(
    await http("/chamados", {
      method: "POST",
      body: { assunto: a, texto: t },
      headers: await csrfHeaders(),
    }),
  ).data;
}

export async function myTickets(): Promise<ResumoChamado[]> {
  const user = await requireRole([...ALL_ROLES]);
  if (env.USE_MOCK_AUTH) return mockTickets.mine(user.id);
  return many.parse(await http("/chamados", await authed())).data;
}

export async function getTicket(id: string): Promise<Chamado> {
  const user = await requireRole([...ALL_ROLES]);
  if (env.USE_MOCK_AUTH) {
    const c = mockTickets.get(id, user);
    if (!c) throw new Error("Chamado não encontrado.");
    return c;
  }
  return one.parse(
    await http(`/chamados/${encodeURIComponent(id)}`, await authed()),
  ).data;
}

export async function replyTicket(id: string, texto: string): Promise<Chamado> {
  const user = await requireRole([...ALL_ROLES]);
  const t = text(texto, 1, 4000, "A mensagem");
  if (env.USE_MOCK_AUTH) return mockTickets.reply(id, user, t);
  return one.parse(
    await http(`/chamados/${encodeURIComponent(id)}/mensagens`, {
      method: "POST",
      body: { texto: t },
      headers: await csrfHeaders(),
    }),
  ).data;
}

export async function adminTickets(status?: StatusChamado): Promise<ResumoChamado[]> {
  await requireRole(["admin"]);
  if (status && !STATUS_CHAMADO.includes(status)) throw new Error("Status inválido.");
  if (env.USE_MOCK_AUTH) return mockTickets.all(status);
  return many.parse(
    await http(`/admin/chamados${status ? `?status=${status}` : ""}`, await authed()),
  ).data;
}

export async function setTicketStatus(id: string, status: StatusChamado): Promise<Chamado> {
  await requireRole(["admin"]);
  if (!STATUS_CHAMADO.includes(status)) throw new Error("Status inválido.");
  if (env.USE_MOCK_AUTH) return mockTickets.setStatus(id, status);
  return one.parse(
    await http(`/admin/chamados/${encodeURIComponent(id)}/status`, {
      method: "PATCH",
      body: { status },
      headers: await csrfHeaders(),
    }),
  ).data;
}
