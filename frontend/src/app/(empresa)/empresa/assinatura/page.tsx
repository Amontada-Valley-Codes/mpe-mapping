import { MinhaAssinatura } from "@/features/assinatura/components/MinhaAssinatura";
import { EmpresaAssinatura } from "@/features/empresa/components/EmpresaProfile";
import { env } from "@/shared/config/env";

export const metadata = { title: "Assinatura" };

// Com backend, a assinatura real (Stripe); no modo de exemplo, a tela de demonstração.
export default function Page() {
  return env.USE_MOCK_AUTH ? <EmpresaAssinatura /> : <MinhaAssinatura plano="EMPRESA" />;
}
