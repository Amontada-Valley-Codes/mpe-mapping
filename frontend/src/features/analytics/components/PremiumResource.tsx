"use client";
import { useEffect, useRef, useState } from "react";
import { resources, type ResourceId } from "../premium-catalog";
import type { PublicFilters } from "../public-contracts";
import { usePremiumResource } from "../hooks/usePremiumResource";
import { QueryPanel } from "./QueryPanel";
import { AnalysisData } from "./AnalysisData";
import { ExtendedChart } from "./ExtendedChart";
export function PremiumResource({
  id,
  filters,
}: {
  id: ResourceId;
  filters: PublicFilters;
}) {
  const target = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const element = target.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "200px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <section
      ref={target}
      className="min-w-0 rounded-2xl border border-line bg-white p-6"
      aria-label={resources[id].title}
    >
      <h2 className="text-xl font-semibold">{resources[id].title}</h2>
      <div className="mt-5">
        {visible ? (
          <ResourceContent id={id} filters={filters} />
        ) : (
          <div
            className="h-24 rounded-xl bg-canvas"
            aria-label="Análise carregada ao entrar em exibição"
          />
        )}
      </div>
    </section>
  );
}
function ResourceContent({
  id,
  filters,
}: {
  id: ResourceId;
  filters: PublicFilters;
}) {
  const query = usePremiumResource(id, filters);
  return (
    <QueryPanel query={query}>
      {(data) =>
        data.kind === "analysis" ? (
          <AnalysisData
            value={
              id === "general" &&
              data.value &&
              !Array.isArray(data.value) &&
              typeof data.value === "object" &&
              data.value.porte
                ? data.value.porte
                : data.value
            }
          />
        ) : (
          <ExtendedChart data={data.value} />
        )
      }
    </QueryPanel>
  );
}
