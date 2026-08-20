import { DashboardContent } from "@/components/dashboard/dashboard-content";
import { AppLayout } from "@/components/layout/app-layout";

export default function DashboardPage() {
  return (
    <AppLayout titulo="Dashboard">
      <DashboardContent />
    </AppLayout>
  );
}