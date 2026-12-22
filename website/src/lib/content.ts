// Runtime content loading: everything under public/content/ is fetched at
// runtime using BASE_URL so the site works both in dev and on GitHub Pages.
import type { ReactNode } from "react";

export const CONTENT_BASE = `${import.meta.env.BASE_URL}content/`;

export interface ChapterRef { file: string; title: string; blurb?: string; verify?: string }
export interface BookPart { title: string; chapters: ChapterRef[] }
export interface MainBook { title?: string; blurb?: string; parts: BookPart[] }
export interface WorkbookSection { file: string; title: string; blurb?: string; verify?: string }
export interface Workbook { title?: string; blurb?: string; sections: WorkbookSection[] }
export interface TutorialRef { n: number; file: string; title: string }
export interface ComicRef { file: string; title: string; caption: string }
export interface VideoRef { file: string; title: string; description: string }
export interface AuthorInfo { name: string; role: string; cert: string; short: string }
export interface Manifest {
  series: { title: string; subtitle: string; edition: string; author: AuthorInfo };
  books: { main: MainBook; workbook: Workbook };
  tutorials: TutorialRef[];
  comics: ComicRef[];
  videos: VideoRef[];
}

const cache = new Map<string, Promise<unknown>>();

function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  let p = cache.get(key) as Promise<T> | undefined;
  if (!p) {
    p = load().catch((e) => {
      cache.delete(key); // allow a retry after a failed fetch
      throw e;
    });
    cache.set(key, p);
  }
  return p;
}

export function fetchJson<T>(path: string): Promise<T> {
  return cached(`json:${path}`, () =>
    fetch(path).then((r) => {
      if (!r.ok) throw new Error(`${r.status} ${r.statusText} while fetching ${path}`);
      return r.json() as Promise<T>;
    }),
  );
}

export function fetchText(path: string): Promise<string> {
  return cached(`text:${path}`, () =>
    fetch(path).then((r) => {
      if (!r.ok) throw new Error(`${r.status} ${r.statusText} while fetching ${path}`);
      return r.text();
    }),
  );
}

export function getManifest(): Promise<Manifest> {
  return fetchJson<Manifest>(`${CONTENT_BASE}manifest.json`);
}

export function getChapterText(file: string): Promise<string> {
  return fetchText(`${CONTENT_BASE}books/main/${file}`);
}

export function getWorkbookText(file: string): Promise<string> {
  return fetchText(`${CONTENT_BASE}books/workbook/${file}`);
}

export function getTutorialText(file: string): Promise<string> {
  return fetchText(`${CONTENT_BASE}tutorials/${file}`);
}

export function resolveAsset(src: string): string {
  if (/^(https?:)?\/\//.test(src) || src.startsWith("data:")) return src;
  if (src.startsWith("assets/") || src.startsWith("videos/") || src.startsWith("books/")) return CONTENT_BASE + src;
  return src;
}

/** Status banner from a tutorial file's first `Status: ...` line. */
export function parseStatus(md: string): string | null {
  const m = md.match(/^\s*Status:\s*(.+)$/m);
  return m?.[1]?.trim() ?? null;
}

// ---------- Search ----------

export type SearchSource = "Book" | "Workbook" | "Tutorial";

export interface SearchDoc {
  id: string;
  source: SearchSource;
  title: string;
  path: string;
  group?: string;
  text: string;
}

export interface SearchResult {
  doc: SearchDoc;
  score: number;
  snippet: string;
}

/** Strip markdown syntax so the index holds readable prose. */
function stripMarkdown(md: string): string {
  return md
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, "$1")
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^\s*>\s?\[![A-Z]+\]\s*/gm, "")
    .replace(/^\s*[-*+]\s+\[[ x]\]\s+/gim, "")
    .replace(/[*_~|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

let searchIndexPromise: Promise<SearchDoc[]> | null = null;

export function getSearchIndex(): Promise<SearchDoc[]> {
  if (searchIndexPromise) return searchIndexPromise;
  searchIndexPromise = (async () => {
    const m = await getManifest();
    const docs: SearchDoc[] = [];
    for (const part of m.books.main.parts ?? []) {
      for (const ch of part.chapters ?? []) {
        const text = await getChapterText(ch.file).catch(() => "");
        docs.push({ id: `main:${ch.file}`, source: "Book", title: ch.title, path: `/books/main/${ch.file.replace(/\.md$/, "")}`, group: part.title, text: stripMarkdown(text) });
      }
    }
    for (const s of m.books.workbook.sections ?? []) {
      const text = await getWorkbookText(s.file).catch(() => "");
      docs.push({ id: `wb:${s.file}`, source: "Workbook", title: s.title, path: `/books/workbook/${s.file.replace(/\.md$/, "")}`, text: stripMarkdown(text) });
    }
    for (const t of m.tutorials) {
      const text = await getTutorialText(t.file).catch(() => "");
      docs.push({ id: `tut:${t.file}`, source: "Tutorial", title: t.title, path: `/tutorials/${t.file.replace(/\.md$/, "")}`, text: stripMarkdown(text) });
    }
    return docs;
  })();
  searchIndexPromise.catch(() => {
    searchIndexPromise = null; // allow a retry after a failed fetch
  });
  return searchIndexPromise;
}

export function search(docs: SearchDoc[], query: string, limit = 24): SearchResult[] {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];
  const terms = q.split(/\s+/);
  const results: SearchResult[] = [];
  for (const doc of docs) {
    const title = doc.title.toLowerCase();
    const text = doc.text.toLowerCase();
    let score = 0;
    let firstPos = -1;
    for (const term of terms) {
      let hit = false;
      if (title.includes(term)) {
        score += 30 + (title.startsWith(term) ? 20 : 0);
        hit = true;
      }
      const idx = text.indexOf(term);
      if (idx >= 0) {
        score += 6;
        const occurrences = text.split(term).length - 1;
        score += Math.min(occurrences, 10);
        hit = true;
        if (firstPos < 0) firstPos = idx;
      }
      if (!hit) {
        score = 0;
        break;
      }
    }
    if (score > 0) {
      let snippet = "";
      if (firstPos >= 0) {
        const start = Math.max(0, firstPos - 50);
        const raw = doc.text.slice(start, firstPos + terms.join(" ").length + 80);
        snippet = `${start > 0 ? "…" : ""}${raw}`;
      } else {
        snippet = doc.text.slice(0, 140);
      }
      results.push({ doc, score, snippet });
    }
  }
  results.sort((a, b) => b.score - a.score);
  return results.slice(0, limit);
}

/** Split a snippet on the query terms so the UI can highlight matches. */
export function splitOnTerms(snippet: string, query: string): { text: string; hit: boolean }[] {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return [{ text: snippet, hit: false }];
  const re = new RegExp(`(${terms.map((t) => t.replace(/[.*+?^${}()|[\\]\\\\]/g, "\\\\$&")).join("|")})`, "ig");
  return snippet.split(re).map((part) => ({ text: part, hit: terms.includes(part.toLowerCase()) }));
}

// ---------- Markdown import/export helpers ----------

export function docIdFor(prefix: string, file: string): string {
  return `${prefix}:${file.replace(/\.md$/, "")}`;
}

/** Export a Markdown document as a downloadable .md file. */
export function exportMarkdown(filename: string, text: string): void {
  const blob = new Blob([text], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export type MarkdownNode = { type: string; props?: { children?: ReactNode; className?: string; [k: string]: unknown } };

/** Flatten a react-markdown element tree into plain text (for callout detection). */
export function nodeText(children: ReactNode): string {
  if (children === null || children === undefined || typeof children === "boolean") return "";
  if (typeof children === "string" || typeof children === "number") return String(children);
  if (Array.isArray(children)) return children.map((c) => nodeText(c)).join("");
  if (typeof children === "object" && "props" in (children as object)) {
    const props = (children as { props?: { children?: ReactNode } }).props;
    return nodeText(props?.children);
  }
  return "";
}
