import { ThemeToggle } from "@/components/layout/theme-toggle";

export default function Home() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background text-foreground">
      <div className="flex flex-col items-center gap-6">
        <h1 className="text-3xl font-bold">Plataforma SEBRAE MPEs</h1>

        <ThemeToggle />
      </div>
    </main>
  );
}
