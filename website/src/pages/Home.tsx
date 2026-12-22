import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, BookMarked, Compass, Gamepad2, Eye, Hammer, Bug, Wrench, GraduationCap, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ErrorState } from "@/components/Async";
import { getManifest, CONTENT_BASE, type Manifest } from "@/lib/content";
import { usePageTitle } from "@/lib/hooks";

const LADDER = [
  { label: "Explain", icon: BookOpen, note: "Say it in your own words" },
  { label: "See", icon: Eye, note: "Watch the diagrams & comics" },
  { label: "Build", icon: Hammer, note: "Type the four projects" },
  { label: "Break", icon: Bug, note: "Reproduce the classic bugs" },
  { label: "Fix", icon: Wrench, note: "Repair with the right tool" },
  { label: "Teach", icon: GraduationCap, note: "Write the workbook answers" },
];

const PROJECTS = [
  { name: "TaskTracker", tag: "State & Events", note: "The first component, interactive state, localStorage persistence, lists & keys." },
  { name: "WordSeek", tag: "Effects & Data", note: "Fetch with abort, runtime validation, custom hooks — a small word game." },
  { name: "Country Explorer", tag: "Routing & Performance", note: "React Router v7, memoization, bundle splitting across real country data." },
  { name: "DevDeals", tag: "Context & Production", note: "Context-driven storefront with the deploy pipeline and the ship gate." },
];

const STACK = ["React 19", "Vite", "TypeScript 5.x", "Tailwind CSS v4", "React Router v7", "Vitest", "Node 22 LTS"];

export default function Home() {
  usePageTitle("Home");
  const [manifest, setManifest] = useState<Manifest | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = () => {
    setError(null);
    getManifest()
      .then(setManifest)
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load content manifest."));
  };
  useEffect(load, []);

  return (
    <div>
      <section className="border-b border-border bg-gradient-to-b from-primary/10 via-transparent to-transparent">
        <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-14 lg:grid-cols-2 lg:py-20">
          <div>
            <Badge variant="warning" className="mb-4">{manifest?.series.edition ?? "Draft Edition"}</Badge>
            <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">The React Roadmap</h1>
            <p className="mt-3 max-w-xl text-lg text-muted-foreground">
              {manifest?.series.subtitle ?? "From First Render to Production Storefront"} — read the book, work the workbook, follow the tutorials and play the render pipeline.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild size="lg"><Link to="/books/main"><BookOpen aria-hidden /> Read the Book</Link></Button>
              <Button asChild size="lg" variant="outline"><Link to="/books/workbook"><BookMarked aria-hidden /> Open the Workbook</Link></Button>
              <Button asChild size="lg" variant="secondary"><Link to="/game"><Gamepad2 aria-hidden /> Play Commit Run</Link></Button>
              <Button asChild size="lg" variant="ghost"><Link to="/tutorials"><Compass aria-hidden /> Browse Tutorials</Link></Button>
            </div>
          </div>
          <div className="order-first lg:order-last">
            <img src={`${CONTENT_BASE}assets/hero-site.png`} alt="The React Roadmap site art" className="mx-auto w-full max-w-xl rounded-2xl border border-border shadow-xl" />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12" aria-label="The learning ladder">
        <h2 className="text-2xl font-bold">The learning ladder</h2>
        <p className="mt-1 text-muted-foreground">Every chapter moves you up six rungs. The book explains, the diagrams show, the projects build, the exercises break and fix, the workbook makes you teach.</p>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {LADDER.map((s, i) => (
            <Card key={s.label} className="text-center">
              <CardContent className="pt-6">
                <div className="mx-auto mb-2 grid h-10 w-10 place-items-center rounded-full bg-primary/10 text-primary">
                  <s.icon className="h-5 w-5" aria-hidden />
                </div>
                <p className="font-semibold">{i + 1}. {s.label}</p>
                <p className="mt-1 text-xs text-muted-foreground">{s.note}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12" aria-label="The four projects">
        <h2 className="text-2xl font-bold">Four projects, one roadmap</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PROJECTS.map((p) => (
            <Card key={p.name}>
              <CardHeader>
                <Badge variant="violet" className="w-fit">{p.tag}</Badge>
                <CardTitle className="mt-2">{p.name}</CardTitle>
                <CardDescription>{p.note}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12" aria-label="Tech stack">
        <h2 className="text-2xl font-bold">Built on the modern stack</h2>
        <div className="mt-4 flex flex-wrap gap-2">
          {STACK.map((s) => (
            <Badge key={s} variant="secondary" className="px-3 py-1 text-sm">{s}</Badge>
          ))}
        </div>
      </section>

      {error ? <ErrorState message={error} onRetry={load} /> : null}

      {manifest ? (
        <>
          <section className="mx-auto max-w-7xl px-4 py-12" aria-label="Comic strip series">
            <h2 className="text-2xl font-bold">The comic strip series</h2>
            <p className="mt-1 text-muted-foreground">Ten one-panel comics that make the classic React bugs unforgettable.</p>
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {manifest.comics.map((c) => (
                <Card key={c.file} className="overflow-hidden">
                  <img src={CONTENT_BASE + c.file} alt={c.title} loading="lazy" className="aspect-square w-full object-cover" />
                  <CardContent className="pt-3">
                    <p className="text-sm font-semibold">{c.title}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{c.caption}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>

          <section className="mx-auto max-w-7xl px-4 py-12" aria-label="About the author">
            <Card className="mx-auto max-w-3xl">
              <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center">
                <div className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-gradient-to-br from-sky-500 to-violet-600 text-xl font-bold text-white">
                  {manifest.series.author.name.split(" ").map((w) => w[0]).join("")}
                </div>
                <div className="min-w-0">
                  <p className="font-semibold">{manifest.series.author.name}</p>
                  <p className="text-sm text-muted-foreground">{manifest.series.author.role}</p>
                  <p className="text-sm text-muted-foreground">{manifest.series.author.cert}</p>
                  <Button asChild variant="link" className="mt-1 px-0">
                    <Link to="/about">About the author &amp; colophon <ArrowRight aria-hidden /></Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </section>
        </>
      ) : null}
    </div>
  );
}
