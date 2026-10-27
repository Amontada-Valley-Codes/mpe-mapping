import Image from "next/image";
import Link from "next/link";
import { cn } from "@/shared/lib/utils";
export function Brand({
  dark = false,
  className,
}: {
  dark?: boolean;
  className?: string;
}) {
  return (
    <Link href="/" aria-label="Atlas — início" className="inline-flex shrink-0">
      <Image
        src={`/brand/atlas-${dark ? "dark" : "light"}.svg`}
        alt="Atlas"
        width={108}
        height={33}
        priority
        className={cn("h-8 w-auto", className)}
      />
    </Link>
  );
}
