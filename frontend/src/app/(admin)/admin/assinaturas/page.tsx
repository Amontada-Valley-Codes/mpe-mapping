import { Suspense } from "react";
import { AdminSubscriptions } from "@/features/admin/components/AdminSubscriptions";
export const metadata = { title: "Assinaturas" };

export default function Page() {
  return (
    <Suspense>
      <AdminSubscriptions />
    </Suspense>
  );
}
