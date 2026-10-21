"use client";
import { useState, useEffect } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/shared/ui/sonner";
import { useDemoStore } from "@/features/empresa/store";
import { env } from "@/shared/config/env";
export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { staleTime: 30_000, retry: 1 } },
      }),
  );
  useEffect(() => {
    if (env.USE_MOCK_AUTH) void useDemoStore.persist.rehydrate();
  }, []);
  return (
    <QueryClientProvider client={client}>
      {children}
      <Toaster theme="light" richColors position="bottom-right" />
    </QueryClientProvider>
  );
}
