import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Loading, ErrorState } from "@/components/Async";
import { getManifest, CONTENT_BASE, type Manifest } from "@/lib/content";
import { usePageTitle } from "@/lib/hooks";

const COLOPHON = [
  ["Framework", "React 19 — function components and hooks only"],
  ["Build tool", "Vite — instant dev server, hashed production bundles"],
  ["Language", "TypeScript 5.x in strict mode"],
  ["Styling", "Tailwind CSS v4 with CSS-variable design tokens"],
  ["Routing", "React Router v7 with BASE_URL basename for GitHub Pages"],
  ["Testing", "Vitest + Testing Library (behavior over implementation)"],
  ["Runtime", "Node 22 LTS"],
];

export default function About() {
  usePageTitle("About");
  const [manifest, setManifest] = useState<Manifest | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = () => {
    setError(null);
    getManifest()
      .then(setManifest)
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load manifest."));
  };
  useEffect(load, []);

  const chapters = manifest?.books.main.parts?.reduce((n, p) => n + (p.chapters?.length ?? 0), 0) ?? 0;

  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <div className="grid items-center gap-8 sm:grid-cols-[240px_1fr]">
        <img src={`${CONTENT_BASE}assets/cover-art.png`} alt="The React Roadmap cover art" className="w-full max-w-[240px] rounded-2xl border border-border shadow-xl" />
        <div>
          <Badge variant="warning" className="mb-3">Draft Edition</Badge>
          <h1 className="text-3xl font-extrabold tracking-tight">About the author</h1>
          {manifest ? (
            <>
              <p className="mt-2 text-lg font-semibold">{manifest.series.author.name}</p>
              <p className="text-muted-foreground">{manifest.series.author.role}</p>
              <p className="text-sm text-muted-foreground">{manifest.series.author.cert}</p>
              <p className="mt-4 leading-7">{manifest.series.author.short}</p>
            </>
          ) : null}
        </div>
      </div>

      {error ? <ErrorState message={error} onRetry={load} /> : null}
      {!manifest && !error ? <Loading /> : null}

      {manifest ? (
        <>
          <Card className="mt-10">
            <CardHeader>
              <CardTitle>The suite in numbers</CardTitle>
              <CardDescription>Everything ships as one static site — content loads at runtime from /content.</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-4 sm:grid-cols-5">
              {[
                [chapters, "book chapters"],
                [manifest.books.workbook.sections?.length ?? 0, "workbook sections"],
                [manifest.tutorials.length, "tutorials"],
                [manifest.comics.length, "comics"],
                [manifest.videos.length, "video"],
              ].map(([n, label]) => (
                <div key={String(label)} className="rounded-lg bg-muted/60 p-3 text-center">
                  <p className="text-2xl font-bold text-primary">{n}</p>
                  <p className="text-xs text-muted-foreground">{label}</p>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="mt-8">
            <CardHeader>
              <CardTitle>Colophon</CardTitle>
              <CardDescription>How this site is built, and why each choice was made.</CardDescription>
            </CardHeader>
            <CardContent className="divide-y divide-border">
              {COLOPHON.map(([k, v]) => (
                <div key={k} className="flex flex-col gap-1 py-2.5 sm:flex-row sm:gap-4">
                  <p className="w-32 shrink-0 text-sm font-semibold">{k}</p>
                  <p className="text-sm text-muted-foreground">{v}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  );
}
