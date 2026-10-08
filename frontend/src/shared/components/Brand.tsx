import Image from "next/image";
import Link from "next/link";
export function Brand({ dark = false }: { dark?: boolean }) {
  return (
    <Link href="/" aria-label="Atlas — início" className="inline-flex shrink-0">
      <Image
        src={`/brand/atlas-${dark ? "dark" : "light"}.svg`}
        alt="Atlas"
        width={108}
        height={33}
        priority
        className="h-8 w-auto"
      />
    </Link>
  );
}
