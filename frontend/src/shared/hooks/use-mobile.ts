"use client";
import { useSyncExternalStore } from "react";
const query = "(max-width: 767px)";
const subscribe = (callback: () => void) => {
  const m = window.matchMedia(query);
  m.addEventListener("change", callback);
  return () => m.removeEventListener("change", callback);
};
const getSnapshot = () => window.matchMedia(query).matches;
export function useIsMobile() {
  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}
