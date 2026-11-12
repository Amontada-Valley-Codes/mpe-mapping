import { loaders } from "@/features/analytics/api/loaders";
import { publicFiltersSchema } from "@/features/analytics/public-contracts";

// GET em vez de server action: o navegador manda server actions uma de cada vez,
// e cada página do painel lê umas 15 análises. Por GET elas saem em paralelo.
export async function GET(
  request: Request,
  { params }: { params: Promise<{ tipo: string }> },
) {
  const { tipo } = await params;
  // Dado de assinante: nunca guardar em cache compartilhado.
  const headers = { "Cache-Control": "private, no-store" };
  if (!Object.hasOwn(loaders, tipo))
    return Response.json(
      { ok: false, message: "Análise inexistente." },
      { status: 404, headers },
    );

  const q = new URL(request.url).searchParams;
  const ano = (nome: string) => (q.has(nome) ? Number(q.get(nome)) : undefined);
  const filtros = publicFiltersSchema.safeParse({
    municipality: q.get("municipio") ?? "",
    startYear: ano("de"),
    endYear: ano("ate"),
  });
  if (!filtros.success)
    return Response.json(
      { ok: false, message: "Filtros inválidos." },
      { status: 400, headers },
    );

  const carregar = loaders[tipo as keyof typeof loaders] as (
    f: typeof filtros.data,
  ) => Promise<unknown>;
  return Response.json(await carregar(filtros.data), { headers });
}
