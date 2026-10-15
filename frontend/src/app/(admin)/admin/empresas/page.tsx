import { Suspense } from "react";
import { AdminCompanies } from "@/features/admin/components/AdminCompanies";

export default function Page() {
  return (
    <Suspense>
      <AdminCompanies />
    </Suspense>
  );
}
