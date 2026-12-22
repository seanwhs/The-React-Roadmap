import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, BookOpen, BookMarked, Compass, Loader2, RefreshCw } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { getSearchIndex, search, splitOnTerms, type SearchDoc, type SearchSource } from "@/lib/content";
import { cn } from "@/lib/utils";

const SOURCE_META: Record<SearchSource, { label: string; icon: typeof BookOpen }> = {
  Book: { label: "Book", icon: BookOpen },
  Workbook: { label: "Workbook", icon: BookMarked },
  Tutorial: { label: "Tutorial", icon: Compass },
};
const SOURCE_ORDER: SearchSource[] = ["Book", "Workbook", "Tutorial"];

export function SearchDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const [query, setQuery] = useState("");
  const [docs, setDocs] = useState<SearchDoc[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  const load = () => {
    setError(null);
    getSearchIndex()
      .then(setDocs)
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load the search index."));
  };

  useEffect(() => {
    if (open && docs === null && error === null) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const results = useMemo(() => (docs ? search(docs, query) : []), [docs, query]);

  const go = (path: string) => {
    onOpenChange(false);
    navigate(path);
  };

  const groups = SOURCE_ORDER.map((src) => ({ src, items: results.filter((r) => r.doc.source === src) })).filter((g) => g.items.length > 0);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl p-0 gap-0">
        <DialogHeader className="px-4 pt-4 pb-2">
          <DialogTitle className="text-base">Search the suite</DialogTitle>
          <DialogDescription>Book chapters, workbook sections and tutorials — in one place.</DialogDescription>
        </DialogHeader>
        <div className="border-b border-border px-4 pb-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search rendering, hooks, effects…"
              aria-label="Search query"
              className="pl-9"
            />
          </div>
        </div>
        <div className="max-h-[50vh] overflow-y-auto p-2" role="listbox" aria-label="Search results">
          {docs === null && !error ? (
            <p className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Building search index…
            </p>
          ) : null}
          {error ? (
            <div className="flex flex-col items-center gap-2 py-6">
              <p className="text-sm text-destructive">{error}</p>
              <Button variant="outline" size="sm" onClick={load} aria-label="Retry building the index">
                <RefreshCw aria-hidden /> Retry
              </Button>
            </div>
          ) : null}
          {docs && query.trim().length < 2 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Type at least two characters.</p>
          ) : null}
          {docs && query.trim().length >= 2 && results.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No matches for “{query}”.</p>
          ) : null}
          {groups.map((g) => {
            const Icon = SOURCE_META[g.src].icon;
            return (
              <div key={g.src} className="mb-2">
                <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{SOURCE_META[g.src].label}</p>
                {g.items.map((r) => (
                  <button
                    key={r.doc.id}
                    onClick={() => go(r.doc.path)}
                    className="flex w-full items-start gap-2 rounded-md px-2 py-2 text-left hover:bg-accent"
                    role="option"
                    aria-selected={false}
                  >
                    <Icon className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{r.doc.title}</span>
                      {r.doc.group ? <span className="block text-[11px] text-muted-foreground">{r.doc.group}</span> : null}
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {splitOnTerms(r.snippet, query).map((part, i) => (
                          <span key={i} className={cn(part.hit && "rounded bg-primary/25 px-0.5 font-semibold text-foreground")}>{part.text}</span>
                        ))}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            );
          })}
        </div>
        <p className="border-t border-border px-4 py-2 text-[11px] text-muted-foreground">
          <Badge variant="secondary" className="mr-1">Ctrl K</Badge> to toggle · <Badge variant="secondary">Esc</Badge> to close
        </p>
      </DialogContent>
    </Dialog>
  );
}
