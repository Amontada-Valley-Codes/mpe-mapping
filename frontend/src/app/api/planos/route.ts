import { readPublicPlans } from "@/features/planos/public";

// GET simples (fora da fila de server actions), para o preço da landing não
// esperar outras consultas da página.
export async function GET() {
  return Response.json({ data: await readPublicPlans() });
}
