"use client";
import { LiveAnalytics } from "./LiveAnalytics";
export function AnalyticsWorkspace(
  props: React.ComponentProps<typeof LiveAnalytics>,
) {
  return <LiveAnalytics {...props} />;
}
