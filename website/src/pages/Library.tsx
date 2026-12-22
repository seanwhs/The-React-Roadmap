import { useEffect, useMemo, useState } from "react";
import { get, set, del } from "idb-keyval";
import { Plus, Trash2, Download, Upload, FileText, Video as VideoIcon, ImageIcon, BookOpen, ScrollText, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Markdown } from "@/components/Markdown";
import { CONTENT_BASE, getManifest, type Manifest } from "@/lib/content";
import { usePageTitle } from "@/lib/hooks";
import { cn, formatBytes } from "@/lib/utils";

type Shelf = "Books" | "Docs" | "Comics" | "Videos" | "Stories";
const SHELVES: Shelf[] = ["Books", "Docs", "Comics", "Videos", "Stories"];
const MAX_BYTES = 25 * 1024 * 1024;

interface LibraryItem {
  id: string;
  shelf: Shelf;
  title: string;
  kind: "file" | "url";
  url?: string;
  blobKey?: string;
  mime?: string;
  size?: number;
  addedAt: number;
}

interface SeedItem { shelf: Shelf; title: string; path: string; kind: "pdf" | "video" | "image" | "doc"; note?: string }

const ITEMS_KEY = "library:items";
const blobKey = (id: string) => `library:blob:${id}`;

function seedItems(m: Manifest | null): SeedItem[] {
  const seeds: SeedItem[] = [
    { shelf: "Books", title: "The React Roadmap — Main Book", path: `${CONTENT_BASE}books/main-book.pdf`, kind: "pdf", note: "Shipped with the suite" },
    { shelf: "Books", title: "The Companion Workbook", path: `${CONTENT_BASE}books/companion-workbook.pdf`, kind: "pdf", note: "Shipped with the suite" },
  ];
  for (const c of m?.comics ?? []) seeds.push({ shelf: "Comics", title: c.title, path: CONTENT_BASE + c.file, kind: "image", note: c.caption });
  for (const v of m?.videos ?? []) seeds.push({ shelf: "Videos", title: v.title, path: CONTENT_BASE + v.file, kind: "video", note: v.description });
  for (const t of m?.tutorials ?? []) seeds.push({ shelf: "Docs", title: t.title, path: `${CONTENT_BASE}tutorials/${t.file}`, kind: "doc", note: "Tutorial (read online)" });
  return seeds;
}

export default function Library() {
  usePageTitle("Library");
  const [manifest, setManifest] = useState<Manifest | null>(null);
  const [items, setItems] = useState<LibraryItem[]>([]);
  const [shelf, setShelf] = useState<Shelf>("Books");
  const [addOpen, setAddOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newFile, setNewFile] = useState<File | null>(null);
  const [newUrl, setNewUrl] = useState("");
  const [addError, setAddError] = useState<string | null>(null);
  const [viewing, setViewing] = useState<{ title: string; url: string; kind: string; md?: string; downloadable?: boolean } | null>(null);

  useEffect(() => {
    getManifest().then(setManifest).catch(() => setManifest(null));
    get<LibraryItem[]>(ITEMS_KEY).then((v) => setItems(v ?? [])).catch(() => undefined);
  }, []);

  const persist = (next: LibraryItem[]) => {
    setItems(next);
    void set(ITEMS_KEY, next);
  };

  const seeds = useMemo(() => seedItems(manifest), [manifest]);

  const addItem = async () => {
    setAddError(null);
    const title = newTitle.trim() || newFile?.name || "Untitled";
    if (newUrl.trim()) {
      persist([{ id: crypto.randomUUID(), shelf, title, kind: "url", url: newUrl.trim(), addedAt: Date.now() }, ...items]);
      setAddOpen(false); setNewTitle(""); setNewUrl("");
      return;
    }
    if (!newFile) { setAddError("Choose a file or paste a URL."); return; }
    if (newFile.size > MAX_BYTES) { setAddError(`That file is ${formatBytes(newFile.size)} — the shelf cap is 25 MB. Try a smaller file or add a URL instead.`); return; }
    const id = crypto.randomUUID();
    const buffer = await newFile.arrayBuffer();
    await set(blobKey(id), buffer);
    persist([{ id, shelf, title, kind: "file", blobKey: blobKey(id), mime: newFile.type || "application/octet-stream", size: newFile.size, addedAt: Date.now() }, ...items]);
    setAddOpen(false); setNewTitle(""); setNewFile(null);
  };

  const removeItem = async (item: LibraryItem) => {
    if (item.blobKey) await del(item.blobKey);
    persist(items.filter((i) => i.id !== item.id));
  };

  const openItem = async (item: LibraryItem) => {
    if (item.kind === "url" && item.url) { window.open(item.url, "_blank", "noopener"); return; }
    if (!item.blobKey) return;
    const buffer = await get<ArrayBuffer>(item.blobKey);
    if (!buffer) { setAddError("The stored blob for this item is missing."); return; }
    const blob = new Blob([buffer], { type: item.mime });
    const url = URL.createObjectURL(blob);
    if (item.mime === "text/markdown" || item.mime === "text/plain") {
      const md = await blob.text();
      setViewing({ title: item.title, url, kind: item.mime, md });
    } else {
      setViewing({ title: item.title, url, kind: item.mime ?? "application/octet-stream", downloadable: true });
    }
  };

  const exportPack = async () => {
    const files: Record<string, string> = {};
    const refs: Record<string, { blobKey: string; mime: string }> = {};
    for (const it of items) {
      if (!it.blobKey) continue;
      const buffer = (await get<ArrayBuffer>(it.blobKey)) ?? new ArrayBuffer(0);
      if (buffer.byteLength <= 2 * 1024 * 1024) {
        files[it.id] = btoa(String.fromCharCode(...new Uint8Array(buffer)));
      } else {
        refs[it.id] = { blobKey: it.blobKey, mime: it.mime ?? "application/octet-stream" };
      }
    }
    const pack = { app: "the-react-roadmap-library", version: 1, exportedAt: new Date().toISOString(), items, inlineFiles: files, externalRefs: refs };
    const blob = new Blob([JSON.stringify(pack)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "react-roadmap-library-pack.json"; a.click();
    URL.revokeObjectURL(url);
  };

  const importPack = async (file: File) => {
    try {
      const pack = JSON.parse(await file.text()) as { items: LibraryItem[]; inlineFiles: Record<string, string> };
      for (const [id, b64] of Object.entries(pack.inlineFiles ?? {})) {
        const bytes = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
        await set(blobKey(id), bytes.buffer);
      }
      const existing = new Set(items.map((i) => i.id));
      persist([...(pack.items ?? []).filter((i) => !existing.has(i.id)), ...items]);
    } catch {
      setAddError("That pack could not be imported — is it a valid library export?");
    }
  };

  const seedIcon = (kind: string) => (kind === "video" ? VideoIcon : kind === "image" ? ImageIcon : kind === "pdf" ? BookOpen : FileText);
  const itemIcon = (mime?: string) => (mime?.startsWith("video/") ? VideoIcon : mime?.startsWith("image/") ? ImageIcon : mime?.includes("pdf") ? BookOpen : FileText);

  const renderSeed = (s: SeedItem) => {
    const Icon = seedIcon(s.kind);
    return (
      <Card key={s.path} className="overflow-hidden">
        <CardContent className="p-4">
          <div className="flex items-start gap-3">
            <Icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{s.title}</p>
              {s.note ? <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{s.note}</p> : null}
              <div className="mt-2 flex flex-wrap gap-2">
                <Badge variant="secondary">Shipped</Badge>
                {s.kind === "doc" ? (
                  <Button asChild size="sm" variant="ghost"><a href={s.path.replace(/\.md$/, "")} aria-label={`Read ${s.title} online`}>Read<ExternalLink aria-hidden /></a></Button>
                ) : (
                  <Button size="sm" variant="ghost" onClick={() => setViewing({ title: s.title, url: s.path, kind: s.kind, downloadable: s.kind !== "doc" })} aria-label={`View ${s.title}`}>View</Button>
                )}
                <Button asChild size="sm" variant="ghost"><a href={s.path} download aria-label={`Download ${s.title}`}>Download</a></Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  };

  const renderItem = (item: LibraryItem) => {
    const Icon = item.kind === "url" ? ExternalLink : itemIcon(item.mime);
    return (
      <Card key={item.id} className="overflow-hidden">
        <CardContent className="p-4">
          <div className="flex items-start gap-3">
            <Icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{item.title}</p>
              <p className="mt-1 text-xs text-muted-foreground">{item.kind === "url" ? item.url : `${item.mime} · ${formatBytes(item.size ?? 0)}`}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button size="sm" variant="ghost" onClick={() => void openItem(item)} aria-label={`Open ${item.title}`}>View</Button>
                {item.blobKey ? <Button size="sm" variant="ghost" onClick={() => void openItem(item)} aria-label={`Download ${item.title}`}><Download aria-hidden /></Button> : null}
                <Button size="sm" variant="ghost" className="text-destructive" onClick={() => void removeItem(item)} aria-label={`Delete ${item.title}`}><Trash2 aria-hidden /></Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-12">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-3xl font-extrabold tracking-tight">Your library</h1>
          <p className="mt-1 text-muted-foreground">Shelve PDFs, docs, comics and videos alongside everything shipped with the suite. Files live in your browser (IndexedDB, 25 MB cap per file).</p>
        </div>
        <div className="flex gap-2">
          <Dialog open={addOpen} onOpenChange={(v) => { setAddOpen(v); setAddError(null); }}>
            <DialogTrigger asChild><Button><Plus aria-hidden /> Add item</Button></DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Add to the library</DialogTitle><DialogDescription>Pick a shelf, then a file or a URL.</DialogDescription></DialogHeader>
              <div className="grid gap-4">
                <div className="grid gap-1.5">
                  <Label htmlFor="shelf">Shelf</Label>
                  <Tabs value={shelf} onValueChange={(v) => setShelf(v as Shelf)}>
                    <TabsList className="flex-wrap h-auto"><TabsTrigger value="Books">Books</TabsTrigger><TabsTrigger value="Docs">Docs</TabsTrigger><TabsTrigger value="Comics">Comics</TabsTrigger><TabsTrigger value="Videos">Videos</TabsTrigger><TabsTrigger value="Stories">Stories</TabsTrigger></TabsList>
                  </Tabs>
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="title">Title</Label>
                  <Input id="title" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="My annotated chapter notes" />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="file">File (.md/.txt for Docs · .pdf/.docx for Books · image for Comics · .mp4 for Videos)</Label>
                  <input id="file" type="file" onChange={(e) => setNewFile(e.target.files?.[0] ?? null)} className="text-sm file:mr-3 file:rounded-md file:border-0 file:bg-secondary file:px-3 file:py-1.5 file:text-sm" aria-label="Choose a file" />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="url">…or an external URL</Label>
                  <Input id="url" value={newUrl} onChange={(e) => setNewUrl(e.target.value)} placeholder="https://example.com/video.mp4" />
                </div>
                {addError ? <p className="text-sm text-destructive" role="alert">{addError}</p> : null}
              </div>
              <DialogFooter><Button onClick={() => void addItem()} aria-label="Save item to library">Save to shelf</Button></DialogFooter>
            </DialogContent>
          </Dialog>
          <Button variant="outline" onClick={() => void exportPack()} aria-label="Export library pack"><Download aria-hidden /> Export</Button>
          <label className={cn("inline-flex h-9 cursor-pointer items-center gap-2 rounded-md border border-border bg-background px-4 text-sm font-medium hover:bg-accent")} aria-label="Import library pack">
            <Upload aria-hidden /> Import
            <input type="file" accept="application/json" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) void importPack(f); }} />
          </label>
        </div>
      </div>

      <Tabs value={shelf} onValueChange={(v) => setShelf(v as Shelf)} className="mt-6">
        <TabsList aria-label="Library shelves">{SHELVES.map((s) => <TabsTrigger key={s} value={s}>{s}</TabsTrigger>)}</TabsList>
      </Tabs>

      <section className="mt-6" aria-label="Shipped with the suite">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground"><ScrollText className="h-4 w-4" aria-hidden /> Shipped with the suite</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {seeds.filter((s) => s.shelf === shelf).map(renderSeed)}
        </div>
      </section>

      <section className="mt-8" aria-label="Your shelf">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">Your shelf</h2>
        {items.filter((i) => i.shelf === shelf).length === 0 ? (
          <p className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">Nothing here yet — use “Add item” to put your first {shelf.toLowerCase() === "stories" ? "story" : shelf.toLowerCase().replace(/s$/, "")} on the shelf.</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.filter((i) => i.shelf === shelf).map(renderItem)}
          </div>
        )}
      </section>

      {addError && !addOpen ? <p className="mt-4 text-sm text-destructive" role="alert">{addError}</p> : null}

      <Dialog open={viewing !== null} onOpenChange={(v) => { if (!v) { if (viewing?.url.startsWith("blob:")) URL.revokeObjectURL(viewing.url); setViewing(null); } }}>
        <DialogContent className="max-w-3xl">
          <DialogHeader><DialogTitle>{viewing?.title}</DialogTitle></DialogHeader>
          {viewing?.md ? (
            <div className="max-h-[60vh] overflow-y-auto rounded-md border border-border p-4"><Markdown docId="library-view">{viewing.md}</Markdown></div>
          ) : viewing?.kind === "pdf" ? (
            <iframe src={viewing.url} title={viewing.title} className="h-[65vh] w-full rounded-md border border-border" />
          ) : viewing?.kind === "video" ? (
            <video src={viewing.url} controls className="max-h-[65vh] w-full rounded-md border border-border" />
          ) : viewing?.kind === "image" ? (
            <img src={viewing.url} alt={viewing.title} className="max-h-[65vh] w-full rounded-md border border-border object-contain" />
          ) : viewing?.url.startsWith("blob:") ? (
            <div className="flex flex-col items-center gap-3 py-8 text-center text-sm text-muted-foreground">
              Inline preview is not available for this file type.
              <Button asChild variant="outline"><a href={viewing.url} download>Download file</a></Button>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
