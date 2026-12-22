import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loading, ErrorState } from "@/components/Async";
import { Markdown } from "@/components/Markdown";
import { getManifest, getTutorialText, parseStatus, docIdFor, type TutorialRef } from "@/lib/content";
import { usePageTitle } from "@/lib/hooks";

export default function TutorialReader() {
  const { file: param } = useParams();
  const [tutorial, setTutorial] = useState<TutorialRef | null>(null);
  const [tutorials, setTutorials] = useState<TutorialRef[]>([]);
  const [text, setText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  usePageTitle(tutorial?.title ?? "Tutorial");

  const load = () => {
    setError(null);
    getManifest()
      .then(async (m) => {
        setTutorials(m.tutorials);
        const target = m.tutorials.find((t) => t.file.replace(/\.md$/, "") === param);
        setTutorial(target ?? null);
        if (target) {
          const md = await getTutorialText(target.file);
          setText(md);
        } else if (param) {
          setError(`Tutorial "${param}" was not found in the manifest.`);
        }
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load the tutorial."));
  };
  useEffect(load, [param]); // eslint-disable-line react-hooks/exhaustive-deps

  const index = tutorial ? tutorials.findIndex((t) => t.file === tutorial.file) : -1;
  const prev = index > 0 ? tutorials[index - 1] : undefined;
  const next = index >= 0 && index < tutorials.length - 1 ? tutorials[index + 1] : undefined;
  const status = text ? parseStatus(text) : null;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="mx-auto max-w-prose">
        <Link to="/tutorials" className="text-sm text-muted-foreground hover:text-foreground">← All tutorials</Link>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {tutorial ? <Badge variant="outline" className="tabular-nums">Part {String(tutorial.n).padStart(2, "0")}</Badge> : null}
          {status ? <Badge variant={status.toLowerCase().includes("publish") ? "success" : status.toLowerCase().includes("draft") ? "warning" : "info"}>{status}</Badge> : null}
        </div>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">{tutorial?.title ?? "Tutorial"}</h1>
        {error ? <ErrorState message={error} onRetry={load} /> : null}
        {!text && !error ? <Loading label="Loading tutorial…" /> : null}
        {text && tutorial ? <Markdown key={tutorial.file} docId={docIdFor("tut", tutorial.file)}>{text}</Markdown> : null}
        <nav className="mt-10 flex flex-col gap-3 border-t border-border pt-6 sm:flex-row sm:justify-between" aria-label="Tutorial navigation">
          {prev ? <Button asChild variant="outline"><Link to={`/tutorials/${prev.file.replace(/\.md$/, "")}`}><ArrowLeft aria-hidden /> {prev.title}</Link></Button> : <span />}
          {next ? <Button asChild variant="outline"><Link to={`/tutorials/${next.file.replace(/\.md$/, "")}`}>{next.title} <ArrowRight aria-hidden /></Link></Button> : <span />}
        </nav>
      </div>
    </div>
  );
}
