import { cn } from "@/shared/lib/utils";

export type DotSegment = { color: string; count: number };

/**
 * Cem pontos, cada um vale 1%. É a assinatura visual do Atlas:
 * o ponto vem da logo e deixa uma proporção fácil de contar.
 */
export function DotGrid({
  segments,
  label,
  empty = "#dce5ed",
  className,
}: {
  segments: DotSegment[];
  label: string;
  empty?: string;
  className?: string;
}) {
  const colors: string[] = [];
  for (const segment of segments)
    for (let i = 0; i < segment.count && colors.length < 100; i++)
      colors.push(segment.color);
  while (colors.length < 100) colors.push(empty);
  return (
    <div
      role="img"
      aria-label={label}
      className={cn("grid aspect-square grid-cols-10 gap-[5%]", className)}
    >
      {colors.map((color, index) => (
        <span
          key={index}
          className="rounded-full"
          style={{ backgroundColor: color }}
        />
      ))}
    </div>
  );
}
