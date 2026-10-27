import { requireRole } from "@/features/auth/server/session";
import { Checkout } from "@/features/billing/components/Checkout";
export const metadata = { title: "Assinatura" };
export default async function Page() {
  await requireRole(["empresa"]);
  return <Checkout />;
}
