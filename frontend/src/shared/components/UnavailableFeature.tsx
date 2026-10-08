import Link from "next/link";
import { ArrowUpRight, Clock3 } from "lucide-react";
import { PageHeader } from "@/shared/layouts/PageHeader";

export function UnavailableFeature({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <section className="mx-auto w-full max-w-5xl py-8">
      <PageHeader
        title={title}
        description="Mais possibilidades para o seu próximo passo."
      />
      <div className="panel px-7 py-12 md:px-12">
        <Clock3 size={28} className="text-blue-600" />
        <p className="eyebrow mt-7">EM PREPARAÇÃO</p>
        <h2 className="max-w-xl text-2xl font-medium tracking-tight">
          Este recurso ainda não está disponível.
        </h2>
        <p className="mt-4 max-w-xl text-sm leading-7 text-slate-500">
          {description ??
            "Esta área será ativada quando o serviço estiver disponível. Por enquanto, você pode explorar as análises públicas do Atlas."}
        </p>
        <Link href="/poder-publico" className="text-link mt-7">
          Explorar dados públicos <ArrowUpRight size={17} />
        </Link>
      </div>
    </section>
  );
}
