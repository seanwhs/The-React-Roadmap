import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Menu, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { Loading, ErrorState } from "@/components/Async";
import { Markdown } from "@/components/Markdown";
import { getManifest, getWorkbookText, exportMarkdown, docIdFor, type WorkbookSection } from "@/lib/content";
import { useLocalStorage, usePageTitle, useScrollPercent } from "@/lib/hooks";
import { cn } from "@/lib/utils";

export default function WorkbookReader() {
  const { section } = useParams();
  const navigate = useNavigate();
  const [manifest, setManifest] = useState<Awaited<ReturnType<typeof getManifest>> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState<string | null>(null);
  const [textError, setTextError] = useState<string | null>(null);

  const load = () => {
    setError(null);
    getManifest().then(setManifest).catch((e) => setError(e instanceof Error ? e.message : "Failed to load the manifest."));
  };
  useEffect(load, []);

  const sections: WorkbookSection[] = manifest?.books.workbook.sections ?? [];
  const file = section ? `${section}.md` : undefined;
  const item = file ? sections.find((s) => s.file === file) : undefined;
  const index = item ? sections.findIndex((s) => s.file === item.file) : -1;

  useEffect(() => {
    if (manifest && !section && sections.length > 0) navigate(`/books/workbook/${sections[0]!.file.replace(/\.md$/, "")}`, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [manifest, section]);

  useEffect(() => {
    if (!item) return;
    setText(null);
    setTextError(null);
    getWorkbookText(item.file)
      .then(setText)
      .catch((e) => setTextError(e instanceof Error ? e.message : "Failed to load the section."));
  }, [item?.file]); // eslint-disable-line react-hooks/exhaustive-deps

  const pct = useScrollPercent();
  const [saved, setSaved] = useLocalStorage<number>(`reading-progress:${item ? docIdFor("wb", item.file) : "none"}`, 0);
  usePageTitle(item?.title ?? "Companion Workbook");

  useEffect(() => {
    if (pct - saved >= 2 || (pct >= 100 && saved < 100)) setSaved(pct);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pct]);

  const prev = index > 0 ? sections[index - 1] : undefined;
  const next = index >= 0 && index < sections.length - 1 ? sections[index + 1] : undefined;

  const Sidebar = (
    <nav aria-label="Workbook sections" className="text-sm">
      {(manifest?.books.workbook.sections ?? []).map((s) => {
        const slug = s.file.replace(/\.md$/, "");
        return (
          <Link key={s.file} to={`/books/workbook/${slug}`} className={cn("block rounded-md px-2 py-1.5 text-muted-foreground hover:bg-accent hover:text-foreground", section === slug && "bg-accent font-medium text-foreground")}>
            {s.title}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="fixed inset-x-0 top-14 z-30 h-0.5 bg-transparent">
        <div className="h-full bg-primary transition-[width]" style={{ width: `${pct}%` }} role="progressbar" aria-label="Reading progress" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} />
      </div>
      <div className="grid gap-8 lg:grid-cols-[260px_1fr]">
        <aside className="hidden lg:block">
          <div className="sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto pr-2">{Sidebar}</div>
        </aside>
        <div className="min-w-0">
          <div className="mb-6 flex flex-wrap items-center gap-2">
            <Dialog>
              <DialogTrigger asChild>
                <Button variant="outline" size="sm" className="lg:hidden" aria-label="Open section list"><Menu aria-hidden /> Sections</Button>
              </DialogTrigger>
              <DialogContent className="max-w-md">
                <DialogHeader><DialogTitle>Workbook sections</DialogTitle><DialogDescription>Pick a section to jump to it.</DialogDescription></DialogHeader>
                <div className="max-h-[60vh] overflow-y-auto">{Sidebar}</div>
              </DialogContent>
            </Dialog>
            <Badge variant="secondary">Companion Workbook</Badge>
            {saved >= 100 ? <Badge variant="success">Completed</Badge> : saved > 0 ? <span className="text-xs text-muted-foreground">{Math.round(saved)}% read</span> : null}
            <Button variant="ghost" size="sm" className="ml-auto" onClick={() => item && exportMarkdown(item.file, text ?? "")} disabled={!text} aria-label="Export section as markdown"><Download aria-hidden /> .md</Button>
          </div>
          <h1 className="text-3xl font-bold tracking-tight">{item?.title ?? "Companion Workbook"}</h1>
          {error ? <ErrorState message={error} onRetry={load} /> : null}
          {textError ? <ErrorState message={textError} onRetry={load} /> : null}
          {!text && !error && !textError ? <Loading label="Loading section…" /> : null}
          {text && item ? <Markdown key={item.file} docId={docIdFor("wb", item.file)}>{text}</Markdown> : null}
          {text && item?.verify ? (
            <div className="mt-8 rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-4 text-sm" role="note">
              <p className="font-semibold text-emerald-600 dark:text-emerald-300">Verify your understanding</p>
              <p className="mt-1 text-foreground/90">{item.verify}</p>
            </div>
          ) : null}
          <nav className="mt-10 flex flex-col gap-3 border-t border-border pt-6 sm:flex-row sm:justify-between" aria-label="Section navigation">
            {prev ? <Button asChild variant="outline"><Link to={`/books/workbook/${prev.file.replace(/\.md$/, "")}`}><ArrowLeft aria-hidden /> {prev.title}</Link></Button> : <span />}
            {next ? <Button asChild variant="outline"><Link to={`/books/workbook/${next.file.replace(/\.md$/, "")}`}>{next.title} <ArrowRight aria-hidden /></Link></Button> : <span />}
          </nav>
        </div>
      </div>
    </div>
  );
}
