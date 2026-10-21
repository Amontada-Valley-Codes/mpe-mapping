import { PageSkeleton } from "@/shared/components/Feedback";
export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-6xl p-8">
      <PageSkeleton />
    </div>
  );
}
