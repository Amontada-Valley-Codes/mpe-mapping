import { Suspense } from "react";
import { AdminSubscriptions } from "@/features/admin/components/AdminSubscriptions";

export default function Page() {
  return (
    <Suspense>
      <AdminSubscriptions />
    </Suspense>
  );
}
