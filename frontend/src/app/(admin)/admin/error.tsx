"use client";
import { SectionError } from "@/shared/components/SectionError";

export default function Error({ retry }: { error: Error; retry: () => void }) {
  return <SectionError retry={retry} />;
}
