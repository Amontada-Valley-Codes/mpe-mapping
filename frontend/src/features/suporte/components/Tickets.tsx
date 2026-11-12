"use client";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CircleCheck, Clock, MessageSquarePlus, Send } from "lucide-react";
import {
  adminTickets,
  getTicket,
  myTickets,
  openTicket,
  replyTicket,
  setTicketStatus,
} from "../api";
import {
  ATENDIMENTO,
  CATEGORIAS_CHAMADO,
  CATEGORIA_LABEL,
  STATUS_LABEL,
  STATUS_VISIVEIS,
  type CategoriaChamado,
  type ResumoChamado,
  type StatusChamado,
} from "../types";

const field =
  "w-full rounded-lg border border-input bg-white px-3 py-2.5 text-base text-ink outline-none focus:border-primary focus:ring-[3px] focus:ring-primary/20";

const when = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });

const STATUS_STYLE: Record<StatusChamado, string> = {
  ABERTO: "bg-warning-tint text-warning",
  EM_ANDAMENTO: "bg-warning-tint text-warning",
  RESOLVIDO: "bg-success-tint text-success",
};

export function StatusTag({ status }: { status: StatusChamado }) {
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-0.5 text-sm font-bold whitespace-nowrap ${STATUS_STYLE[status]}`}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}

/** No celular a conversa fica abaixo da lista: rola até ela ao escolher um chamado. */
function useScrollTo(selected: string | null) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (selected && window.matchMedia("(max-width: 1023px)").matches)
      ref.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [selected]);
  return ref;
}

/** Conversa de um chamado, com resposta e (para o admin) troca de status. */
function Thread({
  id,
  admin,
  created = false,
}: {
  id: string;
  admin: boolean;
  /** Acabou de ser aberto: mostra a confirmação no topo da conversa. */
  created?: boolean;
}) {
  const client = useQueryClient();
  const [text, setText] = useState("");
  const query = useQuery({
    queryKey: ["ticket", id],
    queryFn: () => getTicket(id),
  });
  const refresh = () =>
    void client.invalidateQueries({ queryKey: ["tickets"] });
  const reply = useMutation({
    mutationFn: () => replyTicket(id, text),
    onSuccess: (c) => {
      setText("");
      client.setQueryData(["ticket", id], c);
      refresh();
    },
    onError: (e) => toast.error(e.message),
  });
  const status = useMutation({
    mutationFn: (s: StatusChamado) => setTicketStatus(id, s),
    onSuccess: (c) => {
      client.setQueryData(["ticket", id], c);
      refresh();
      toast.success(`Chamado ${STATUS_LABEL[c.status].toLowerCase()}.`);
    },
    onError: (e) => toast.error(e.message),
  });

  if (query.isPending)
    return (
      <div
        role="status"
        aria-label="Carregando chamado"
        className="h-60 animate-pulse rounded-xl bg-canvas"
      />
    );
  if (query.isError)
    return (
      <p role="alert" className="text-[15px]">
        Não foi possível abrir o chamado.
      </p>
    );
  const c = query.data;

  return (
    <div className="flex flex-col gap-4">
      {created && (
        <p
          role="status"
          className="flex items-start gap-2.5 rounded-xl bg-success-tint p-3.5 text-[15px] text-success"
        >
          <CircleCheck size={20} aria-hidden className="mt-0.5 shrink-0" />
          <span>
            <strong>Chamado enviado com sucesso.</strong> A equipe Atlas responde
            em {ATENDIMENTO.prazo}, aqui nesta conversa.
          </span>
        </p>
      )}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-xl font-bold">{c.assunto}</h2>
          <p className="text-sm text-muted-foreground">
            {CATEGORIA_LABEL[c.categoria]} ·{" "}
            {admin && `${c.usuarioNome} · ${c.usuarioEmail} · `}aberto em{" "}
            {when(c.criadoEm)}
          </p>
        </div>
        {admin ? (
          <label className="flex items-center gap-2 text-sm font-semibold">
            Status
            <select
              value={c.status}
              disabled={status.isPending}
              onChange={(e) => status.mutate(e.target.value as StatusChamado)}
              className="min-h-10 rounded-lg border border-input bg-white px-2 text-[15px]"
            >
              {STATUS_VISIVEIS.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <StatusTag status={c.status} />
        )}
      </div>
      <ol className="flex flex-col gap-3" aria-label="Mensagens">
        {c.mensagens.map((m) => (
          <li
            key={m.id}
            className={`max-w-[85%] rounded-2xl px-4 py-3 text-[15px] ${m.daEquipe ? "self-start bg-[#eef4fb]" : "self-end bg-canvas"}`}
          >
            <p className="mb-1 text-sm font-semibold text-muted-foreground">
              {m.daEquipe ? "Equipe Atlas" : admin ? c.usuarioNome : "Você"} ·{" "}
              {when(m.criadoEm)}
            </p>
            <p className="whitespace-pre-wrap">{m.texto}</p>
          </li>
        ))}
      </ol>
      <form
        className="flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) reply.mutate();
        }}
      >
        <label htmlFor={`resposta-${id}`} className="text-sm font-semibold">
          {admin ? "Responder" : "Escrever mais"}
        </label>
        <textarea
          id={`resposta-${id}`}
          rows={3}
          maxLength={4000}
          value={text}
          onChange={(e) => setText(e.target.value)}
          className={field}
        />
        <button
          type="submit"
          disabled={reply.isPending || !text.trim()}
          className="ds-btn ds-btn-primary self-end"
        >
          <Send size={16} aria-hidden /> Enviar
        </button>
      </form>
    </div>
  );
}

function List({
  items,
  selected,
  onSelect,
  admin,
}: {
  items: ResumoChamado[];
  selected: string | null;
  onSelect: (id: string) => void;
  admin: boolean;
}) {
  if (!items.length)
    return (
      <p className="text-[15px] text-muted-foreground">
        Nenhum chamado por aqui.
      </p>
    );
  return (
    <ul className="flex flex-col gap-2">
      {items.map((c) => (
        <li key={c.id}>
          <button
            type="button"
            aria-current={selected === c.id}
            onClick={() => onSelect(c.id)}
            className={`flex w-full flex-col gap-1 rounded-xl border px-4 py-3 text-left ${selected === c.id ? "border-ink bg-canvas" : "border-line bg-white hover:border-ink"}`}
          >
            <span className="flex items-center justify-between gap-2">
              <span className="truncate font-semibold">{c.assunto}</span>
              <StatusTag status={c.status} />
            </span>
            <span className="text-sm text-muted-foreground">
              {CATEGORIA_LABEL[c.categoria]} ·{" "}
              {admin && `${c.usuarioNome} · `}atualizado {when(c.atualizadoEm)}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** "Falar com o suporte": abrir chamado e acompanhar as respostas. */
export function FaleConosco() {
  const client = useQueryClient();
  const [selected, setSelected] = useState<string | null>(null);
  const [created, setCreated] = useState<string | null>(null);
  const [categoria, setCategoria] = useState<CategoriaChamado | "">("");
  const [assunto, setAssunto] = useState("");
  const [texto, setTexto] = useState("");
  const list = useQuery({ queryKey: ["tickets", "mine"], queryFn: myTickets });
  const threadRef = useScrollTo(selected);
  const open = useMutation({
    mutationFn: () => openTicket(categoria as CategoriaChamado, assunto, texto),
    onSuccess: (c) => {
      setCategoria("");
      setAssunto("");
      setTexto("");
      // Abre a conversa criada, com a confirmação no topo.
      setSelected(c.id);
      setCreated(c.id);
      void client.invalidateQueries({ queryKey: ["tickets"] });
      toast.success("Chamado enviado com sucesso");
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-6">
      <header className="flex flex-col gap-1.5">
        <h1 className="text-[28px] leading-tight font-extrabold tracking-[-0.02em]">
          Falar com o suporte
        </h1>
        <p className="text-[17px] text-ink-2">
          Dúvida, problema ou sugestão? Escreva aqui. A resposta da equipe Atlas
          aparece nesta tela.
        </p>
        <p className="mt-1 flex items-start gap-2.5 rounded-xl border border-line bg-white p-3.5 text-[15px] text-ink-2">
          <Clock size={20} aria-hidden className="mt-0.5 shrink-0 text-info" />
          <span>
            Atendimento de {ATENDIMENTO.horario}.{" "}
            <strong className="text-ink">Respondemos em {ATENDIMENTO.prazo}.</strong>
          </span>
        </p>
      </header>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="flex flex-col gap-6">
          <form
            className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-5"
            onSubmit={(e) => {
              e.preventDefault();
              open.mutate();
            }}
          >
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <MessageSquarePlus size={20} aria-hidden /> Novo chamado
            </h2>
            {/* A categoria ajuda a equipe a encaminhar o atendimento. */}
            <fieldset className="flex flex-col gap-1.5">
              <legend className="mb-1.5 text-sm font-semibold">Categoria</legend>
              <div className="grid grid-cols-2 gap-2">
                {CATEGORIAS_CHAMADO.map((cat) => (
                  <label
                    key={cat}
                    className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 text-[15px] has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-primary/20 ${categoria === cat ? "border-ink bg-canvas font-semibold" : "border-input bg-white hover:border-ink"}`}
                  >
                    <input
                      type="radio"
                      name="categoria"
                      value={cat}
                      required
                      checked={categoria === cat}
                      onChange={() => setCategoria(cat)}
                      className="size-4 accent-[var(--ink)]"
                    />
                    {CATEGORIA_LABEL[cat]}
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Assunto
              <input
                required
                minLength={3}
                maxLength={150}
                value={assunto}
                onChange={(e) => setAssunto(e.target.value)}
                className={field}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Mensagem
              <textarea
                required
                minLength={3}
                maxLength={4000}
                rows={4}
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                className={field}
              />
            </label>
            <button
              type="submit"
              disabled={open.isPending}
              className="ds-btn ds-btn-primary self-start"
            >
              Enviar
            </button>
          </form>
          <section aria-label="Seus chamados" className="flex flex-col gap-3">
            <h2 className="text-lg font-bold">Seus chamados</h2>
            {list.isPending ? (
              <div
                role="status"
                aria-label="Carregando chamados"
                className="h-24 animate-pulse rounded-xl bg-white"
              />
            ) : list.isError ? (
              <p role="alert" className="text-[15px]">
                Não foi possível carregar seus chamados.
              </p>
            ) : (
              <List
                items={list.data}
                selected={selected}
                onSelect={setSelected}
                admin={false}
              />
            )}
          </section>
        </div>
        <div
          ref={threadRef}
          className="scroll-mt-20 rounded-2xl border border-line bg-white p-5 md:p-6"
        >
          {selected ? (
            <Thread
              key={selected}
              id={selected}
              admin={false}
              created={selected === created}
            />
          ) : (
            <p className="text-[15px] text-muted-foreground">
              Escolha um chamado para ver a conversa.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

/** Fila do administrador, com filtro por status. */
export function AdminTickets() {
  const [status, setStatus] = useState<StatusChamado | "">("ABERTO");
  const [selected, setSelected] = useState<string | null>(null);
  const all = useQuery({
    queryKey: ["tickets", "admin"],
    queryFn: () => adminTickets(),
  });
  const threadRef = useScrollTo(selected);
  const items = (all.data ?? []).filter((c) => !status || c.status === status);
  const count = (s: StatusChamado | "") =>
    (all.data ?? []).filter((c) => !s || c.status === s).length;

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-6">
      <header className="flex flex-col gap-1.5">
        <h1 className="text-[28px] leading-tight font-extrabold tracking-[-0.02em]">
          Chamados
        </h1>
        <p className="text-[17px] text-ink-2">
          Mensagens de empresas e gestores. Marque como resolvido quando o
          assunto estiver encerrado.
        </p>
      </header>
      <div
        role="group"
        aria-label="Filtrar por status"
        className="flex flex-wrap gap-2"
      >
        {([...STATUS_VISIVEIS, ""] as const).map((s) => (
          <button
            key={s || "todos"}
            type="button"
            aria-pressed={status === s}
            onClick={() => setStatus(s)}
            className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border-[1.5px] px-4 text-[15px] font-bold ${status === s ? "border-ink bg-ink text-white" : "border-line-mid bg-white text-ink hover:border-ink"}`}
          >
            {s ? STATUS_LABEL[s] : "Todos"}
            <span
              className={`font-medium ${status === s ? "text-on-dark" : "text-ink-3"}`}
            >
              ({count(s)})
            </span>
          </button>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <section aria-label="Lista de chamados">
          {all.isPending ? (
            <div
              role="status"
              aria-label="Carregando chamados"
              className="h-40 animate-pulse rounded-xl bg-white"
            />
          ) : all.isError ? (
            <p role="alert" className="text-[15px]">
              Não foi possível carregar os chamados.
            </p>
          ) : (
            <List
              items={items}
              selected={selected}
              onSelect={setSelected}
              admin
            />
          )}
        </section>
        <div
          ref={threadRef}
          className="scroll-mt-20 rounded-2xl border border-line bg-white p-5 md:p-6"
        >
          {selected ? (
            <Thread key={selected} id={selected} admin />
          ) : (
            <p className="text-[15px] text-muted-foreground">
              Escolha um chamado para responder.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
