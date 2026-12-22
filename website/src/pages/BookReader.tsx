import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Menu, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { Loading, ErrorState } from "@/components/Async";
import { Markdown } from "@/components/Markdown";
import { getManifest, getChapterText, exportMarkdown, docIdFor, type Manifest, type ChapterRef } from "@/lib/content";
import { useLocalStorage, usePageTitle, useScrollPercent } from "@/lib/hooks";
import { cn } from "@/lib/utils";

function useReader<T extends { file: string }>(param: string | undefined, pick: (m: Manifest) => T[], loadText: (file: string) => Promise<string>, basePath: string) {
  const [manifest, setManifest] = useState<Manifest | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState<string | null>(null);
  const [textError, setTextError] = useState<string | null>(null);
  const navigate = useNavigate();

  const load = () => {
    setError(null);
    getManifest()
      .then(setManifest)
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load the manifest."));
  };
  useEffect(load, []);

  const items = manifest ? pick(manifest) : [];
  const file = param ? `${param}.md` : undefined;
  const item = file ? items.find((i) => i.file === file) : undefined;
  const index = item ? items.findIndex((i) => i.file === item.file) : -1;

  useEffect(() => {
    if (manifest && !param && items.length > 0) navigate(`${basePath}/${items[0]!.file.replace(/\.md$/, "")}`, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [manifest, param]);

  useEffect(() => {
    if (!item) return;
    setText(null);
    setTextError(null);
    loadText(item.file)
      .then(setText)
      .catch((e) => setTextError(e instanceof Error ? e.message : "Failed to load the chapter."));
  }, [item?.file]); // eslint-disable-line react-hooks/exhaustive-deps

  return { manifest, error, text, textError, items, item, index, load, setText, reloadText: () => setTextError(textError ? null : textError) };
}

export default function BookReader() {
  const { chId } = useParams();
  const r = useReader(chId, (m) => m.books.main.parts?.flatMap((p) => (p.chapters ?? []).map((c) => ({ ...c, part: p.title }))) ?? [], getChapterText, "/books/main");
  const pct = useScrollPercent();
  const [saved, setSaved] = useLocalStorage<number>(`reading-progress:${r.item ? docIdFor("main", r.item.file) : "none"}`, 0);
  const [navOpen, setNavOpen] = useState(false);
  usePageTitle(r.item?.title ?? "The Book");

  useEffect(() => {
    if (pct - saved >= 2 || (pct >= 100 && saved < 100)) setSaved(pct);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pct]);

  const item = r.item as (ChapterRef & { part?: string }) | undefined;
  const prev = r.index > 0 ? r.items[r.index - 1] : undefined;
  const next = r.index >= 0 && r.index < r.items.length - 1 ? r.items[r.index + 1] : undefined;

  const Sidebar = (
    <nav aria-label="Book chapters" className="space-y-4 text-sm">
      {r.manifest?.books.main.parts?.map((part) => (
        <div key={part.title}>
          <p className="mb-1 px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{part.title}</p>
          {part.chapters?.map((c) => {
            const slug = c.file.replace(/\.md$/, "");
            const key = docIdFor("main", c.file);
            return (
              <Link
                key={c.file}
                to={`/books/main/${slug}`}
                className={cn("block rounded-md px-2 py-1.5 text-muted-foreground hover:bg-accent hover:text-foreground", chId === slug && "bg-accent font-medium text-foreground")}
              >
                {c.title}
                {savedKeyHasProgress(key) ? <span className="ml-1 text-[10px] text-primary">●</span> : null}
              </Link>
            );
          })}
        </div>
      ))}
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
            <Dialog open={navOpen} onOpenChange={setNavOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" size="sm" className="lg:hidden" aria-label="Open chapter list"><Menu aria-hidden /> Chapters</Button>
              </DialogTrigger>
              <DialogContent className="max-w-md">
                <DialogHeader><DialogTitle>Table of contents</DialogTitle><DialogDescription>Pick a chapter to jump to it.</DialogDescription></DialogHeader>
                <div className="max-h-[60vh] overflow-y-auto">{Sidebar}</div>
              </DialogContent>
            </Dialog>
            {item?.part ? <Badge variant="secondary">{item.part}</Badge> : null}
            {saved >= 100 ? <Badge variant="success">Completed</Badge> : saved > 0 ? <span className="text-xs text-muted-foreground">{Math.round(saved)}% read</span> : null}
            <Button variant="ghost" size="sm" className="ml-auto" onClick={() => item && exportMarkdown(item.file, r.text ?? "")} disabled={!r.text} aria-label="Export chapter as markdown">
              <Download aria-hidden /> .md
            </Button>
          </div>
          <h1 className="text-3xl font-bold tracking-tight">{item?.title ?? "The Book"}</h1>
          {r.error ? <ErrorState message={r.error} onRetry={r.load} /> : null}
          {r.textError ? <ErrorState message={r.textError} onRetry={() => { if (item) getChapterText(item.file).then(r.setText); }} /> : null}
          {!r.text && !r.error && !r.textError ? <Loading label="Loading chapter…" /> : null}
          {r.text && item ? <Markdown key={item.file} docId={docIdFor("main", item.file)}>{r.text}</Markdown> : null}
          {r.text && item?.verify ? (
            <div className="mt-8 rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-4 text-sm" role="note">
              <p className="font-semibold text-emerald-600 dark:text-emerald-300">Verify your understanding</p>
              <p className="mt-1 text-foreground/90">{item.verify}</p>
            </div>
          ) : null}
          <nav className="mt-10 flex flex-col gap-3 border-t border-border pt-6 sm:flex-row sm:justify-between" aria-label="Chapter navigation">
            {prev ? (
              <Button asChild variant="outline"><Link to={`/books/main/${prev.file.replace(/\.md$/, "")}`}><ArrowLeft aria-hidden /> {prev.title}</Link></Button>
            ) : <span />}
            {next ? (
              <Button asChild variant="outline"><Link to={`/books/main/${next.file.replace(/\.md$/, "")}`}>{next.title} <ArrowRight aria-hidden /></Link></Button>
            ) : <span />}
          </nav>
        </div>
      </div>
    </div>
  );
}

const progressMemory = new Set<string>();
function savedKeyHasProgress(key: string): boolean {
  try {
    return progressMemory.has(key) || localStorage.getItem(`reading-progress:${key}`) !== null;
  } catch {
    return progressMemory.has(key);
  }
}
