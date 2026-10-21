import { Suspense } from "react";
import { AdminCompanies } from "@/features/admin/components/AdminCompanies";
export const metadata = { title: "Empresas" };

export default function Page() {
  return (
    <Suspense>
      <AdminCompanies />
    </Suspense>
  );
}
