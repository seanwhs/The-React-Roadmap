import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Compass } from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loading, ErrorState } from "@/components/Async";
import { getManifest, getTutorialText, parseStatus, type TutorialRef } from "@/lib/content";
import { usePageTitle } from "@/lib/hooks";

function statusVariant(status: string): "success" | "warning" | "info" {
  const s = status.toLowerCase();
  if (s.includes("publish") || s.includes("final")) return "success";
  if (s.includes("draft") || s.includes("wip")) return "warning";
  return "info";
}

export default function Tutorials() {
  usePageTitle("Tutorials");
  const [tutorials, setTutorials] = useState<TutorialRef[]>([]);
  const [statuses, setStatuses] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const load = () => {
    setError(null);
    getManifest()
      .then(async (m) => {
        setTutorials(m.tutorials);
        const entries = await Promise.all(
          m.tutorials.map(async (t) => [t.file, parseStatus(await getTutorialText(t.file).catch(() => "")) ?? "Status: In progress"] as const),
        );
        setStatuses(Object.fromEntries(entries));
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load tutorials."));
  };
  useEffect(load, []);

  return (
    <div className="mx-auto max-w-7xl px-4 py-12">
      <h1 className="text-3xl font-extrabold tracking-tight">The tutorial series</h1>
      <p className="mt-2 max-w-2xl text-muted-foreground">Eleven engineering articles that build one real project from empty folder to production deploy — each one ends with a status banner so you always know how finished it is.</p>
      {error ? <ErrorState message={error} onRetry={load} /> : null}
      {!error && tutorials.length === 0 ? <Loading label="Loading tutorials…" /> : null}
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {tutorials.map((t) => (
          <Card key={t.file} className="transition-shadow hover:shadow-md">
            <CardHeader>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="tabular-nums">Part {String(t.n).padStart(2, "0")}</Badge>
                {statuses[t.file] ? <Badge variant={statusVariant(statuses[t.file]!)}>{statuses[t.file]!.replace(/^Status:\s*/i, "")}</Badge> : null}
              </div>
              <CardTitle className="text-base leading-snug">
                <Link to={`/tutorials/${t.file.replace(/\.md$/, "")}`} className="hover:text-primary" aria-label={`Read tutorial: ${t.title}`}>{t.title}</Link>
              </CardTitle>
              <CardDescription className="flex items-center gap-1.5">
                <Compass className="h-3.5 w-3.5" aria-hidden /> {t.file}
              </CardDescription>
            </CardHeader>
          </Card>
        ))}
      </div>
    </div>
  );
}
