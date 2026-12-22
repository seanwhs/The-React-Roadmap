
import "highlight.js/styles/github-dark.css";
import { isValidElement, useMemo, useRef, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import { Info, Lightbulb, AlertTriangle, KeyRound, Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import { resolveAsset } from "@/lib/content";
import { useLocalStorage } from "@/lib/hooks";

type CalloutKind = "NOTE" | "TIP" | "IMPORTANT" | "WARNING" | "KEYCONCEPT";

const CALLOUTS: Record<
  CalloutKind,
  { label: string; accent: string; icon: typeof Info }
> = {
  NOTE: { label: "Note", accent: "sky", icon: Info },
  TIP: { label: "Tip", accent: "teal", icon: Lightbulb },
  IMPORTANT: { label: "Important", accent: "indigo", icon: Zap },
  WARNING: { label: "Warning", accent: "amber", icon: AlertTriangle },
  KEYCONCEPT: { label: "Key Concept", accent: "violet", icon: KeyRound },
};

const ACCENT_STYLES: Record<string, string> = {
  sky: "border-sky-500/40 bg-sky-500/10 text-sky-600 dark:text-sky-300",
  teal: "border-teal-500/40 bg-teal-500/10 text-teal-600 dark:text-teal-300",
  indigo: "border-indigo-500/40 bg-indigo-500/10 text-indigo-600 dark:text-indigo-300",
  amber: "border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-300",
  violet: "border-violet-500/40 bg-violet-500/10 text-violet-600 dark:text-violet-300",
};

function detectCallout(node: ReactNode): CalloutKind | null {
  const text = flattenText(node).trim();
  const m = text.match(/^\[!(NOTE|TIP|IMPORTANT|WARNING|KEYCONCEPT)\]/);
  return m ? (m[1] as CalloutKind) : null;
}

function flattenText(node: ReactNode): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(flattenText).join("");
  }
  if (isValidElement(node)) {
    const kids = (node.props as { children?: ReactNode } | undefined)?.children;
    return flattenText(kids);
  }
  return "";
}

/** Remove the [!X] marker from the first text node of the children tree. */
function stripMarker(node: ReactNode, marker: string): ReactNode {
  const walk = (n: ReactNode): ReactNode => {
    if (typeof n === "string") {
      const re = new RegExp(`^\\s*\\[!${marker}\\]\\s*`);
      return n.replace(re, "");
    }

    if (Array.isArray(n)) {
      let stripped = false;

      return n.map((child) => {
        if (!stripped) {
          const out = walk(child);

          if (out !== child) {
            stripped = true;
            return out;
          }
        }

        return child;
      });
    }

    return n;
  };

  return walk(node);
}

function TaskCheck({
  docId,
  idx,
  defaultChecked,
}: {
  docId: string | null;
  idx: number;
  defaultChecked: boolean;
}) {
  const [checked, setChecked] = useLocalStorage<boolean>(
    `reading-progress:${docId ?? "unknown"}:${idx}`,
    defaultChecked,
  );

  return (
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => setChecked(e.target.checked)}
      className="mt-1.5 h-4 w-4 shrink-0 accent-violet-600 cursor-pointer"
      aria-label={`Exercise item ${idx + 1}`}
    />
  );
}

/* eslint-disable @typescript-eslint/no-explicit-any */

function CalloutBlock({
  props,
  kind,
}: {
  props: any;
  kind: CalloutKind;
}) {
  const meta = CALLOUTS[kind];
  const Icon = meta.icon;
  const body = stripMarker(props.children, kind);

  return (
    <div
      className={cn(
        "my-5 rounded-lg border-l-4 border p-4 pl-5",
        ACCENT_STYLES[meta.accent],
      )}
      role="note"
    >
      <p className="flex items-center gap-2 text-sm font-semibold">
        <Icon className="h-4 w-4 shrink-0" aria-hidden />
        {meta.label}
      </p>

      <div className="mt-2 text-sm leading-relaxed text-foreground/90 [&>p]:my-1">
        {body}
      </div>
    </div>
  );
}

function MarkdownTaskLi({
  props,
  docId,
  counter,
}: {
  props: any;
  docId: string | null;
  counter: { i: number };
}) {
  const kids = Array.isArray(props.children)
    ? props.children
    : [props.children];

  const first = kids[0];

  const isCheckbox =
    isValidElement(first) &&
    (first.props as { type?: string }).type === "checkbox";

  if (!isCheckbox) {
    return (
      <li
        className="ml-5 list-disc leading-relaxed"
        {...omit(props)}
      >
        {props.children}
      </li>
    );
  }

  const idx = counter.i++;
  const rest = kids.slice(1);

  return (
    <li className="ml-1 flex items-start gap-2.5 py-0.5 list-none leading-relaxed">
      <TaskCheck
        docId={docId}
        idx={idx}
        defaultChecked={
          (first.props as { checked?: boolean }).checked === true
        }
      />
      <span>{rest}</span>
    </li>
  );
}

function omit(props: any): Record<string, unknown> {
  const { children, node, ...rest } = props ?? {};
  return rest;
}

const LANG_LABEL: Record<string, string> = {
  js: "JavaScript",
  jsx: "JSX",
  ts: "TypeScript",
  tsx: "TSX",
  sh: "Shell",
  bash: "Shell",
  json: "JSON",
  css: "CSS",
  html: "HTML",
  md: "Markdown",
  text: "Text",
};

function CodeBlock({ props }: { props: any }) {
  const child = Array.isArray(props.children)
    ? props.children[0]
    : props.children;

  let lang = "text";

  if (isValidElement(child)) {
    const cls =
      (child.props as { className?: string }).className ?? "";

    const m = cls.match(/language-([\w-]+)/);

    if (m) lang = m[1] ?? "text";
  }

  return (
    <div className="my-5 overflow-hidden rounded-lg border border-zinc-800 bg-[#0d1117]">
      <div className="flex items-center justify-between border-b border-zinc-800 bg-zinc-900/80 px-3 py-1.5">
        <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
          {LANG_LABEL[lang] ?? lang}
        </span>

        <span className="flex gap-1" aria-hidden>
          <i className="h-2 w-2 rounded-full bg-zinc-700" />
          <i className="h-2 w-2 rounded-full bg-zinc-700" />
        </span>
      </div>

      <pre
        className="overflow-x-auto p-4 text-[13px] leading-relaxed text-zinc-200"
        {...omit(props)}
      >
        {props.children}
      </pre>
    </div>
  );
}

export function Markdown({
  children,
  docId,
  className,
}: {
  children: string;
  docId?: string | null;
  className?: string;
}) {
  const counter = useRef({ i: 0 });
  counter.current.i = 0;

  const doc = docId ?? null;

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const components = useMemo(
    () => ({
      blockquote: (props: any) => {
        const kind = detectCallout(props.children);

        if (kind) {
          return <CalloutBlock props={props} kind={kind} />;
        }

        return (
          <blockquote
            className="my-4 border-l-4 border-border pl-4 italic text-muted-foreground"
            {...omit(props)}
          >
            {props.children}
          </blockquote>
        );
      },

      li: (props: any) => (
        <MarkdownTaskLi
          props={props}
          docId={doc}
          counter={counter.current}
        />
      ),

      img: ({ src, alt, ...rest }: any) => (
        <figure className="my-6">
          <img
            src={resolveAsset(String(src ?? ""))}
            alt={alt ?? ""}
            loading="lazy"
            className="mx-auto max-w-full rounded-lg border border-border"
            {...rest}
          />

          {alt ? (
            <figcaption className="mt-2 text-center text-xs text-muted-foreground">
              {alt}
            </figcaption>
          ) : null}
        </figure>
      ),

      table: ({ children, ...rest }: any) => (
        <div
          className="my-6 overflow-x-auto rounded-lg border border-border"
          role="region"
          aria-label="Data table"
          tabIndex={0}
        >
          <table
            className="w-full border-collapse text-sm"
            {...rest}
          >
            {children}
          </table>
        </div>
      ),

      th: (props: any) => (
        <th
          className="border-b border-border bg-muted/50 px-3 py-2 text-left font-semibold"
          {...omit(props)}
        >
          {props.children}
        </th>
      ),

      td: (props: any) => (
        <td
          className="border-b border-border px-3 py-2 align-top"
          {...omit(props)}
        >
          {props.children}
        </td>
      ),

      pre: (props: any) => <CodeBlock props={props} />,

      code: ({ className, children, ...rest }: any) =>
        /language-/.test(className ?? "") ? (
          <code
            className={cn("hljs bg-transparent", className)}
            {...rest}
          >
            {children}
          </code>
        ) : (
          <code
            className="rounded bg-muted px-1.5 py-0.5 text-[0.9em] font-mono text-primary"
            {...rest}
          >
            {children}
          </code>
        ),

      a: ({ children, ...rest }: any) => (
        <a
          className="font-medium text-primary underline underline-offset-4 hover:opacity-80"
          {...rest}
        >
          {children}
        </a>
      ),

      h1: (props: any) => (
        <h1
          className="mt-2 mb-4 text-3xl font-bold tracking-tight"
          {...omit(props)}
        >
          {props.children}
        </h1>
      ),

      h2: (props: any) => (
        <h2
          className="mt-10 mb-3 border-b border-border pb-1.5 text-2xl font-semibold"
          {...omit(props)}
        >
          {props.children}
        </h2>
      ),

      h3: (props: any) => (
        <h3
          className="mt-8 mb-2 text-xl font-semibold"
          {...omit(props)}
        >
          {props.children}
        </h3>
      ),

      p: (props: any) => (
        <p
          className="my-3 leading-7"
          {...omit(props)}
        >
          {props.children}
        </p>
      ),

      ul: (props: any) => (
        <ul
          className="my-3"
          {...omit(props)}
        >
          {props.children}
        </ul>
      ),

      ol: (props: any) => (
        <ol
          className="my-3 ml-5 list-decimal leading-relaxed"
          {...omit(props)}
        >
          {props.children}
        </ol>
      ),

      strong: (props: any) => (
        <strong
          className="font-semibold text-foreground"
          {...omit(props)}
        >
          {props.children}
        </strong>
      ),

      hr: () => <hr className="my-8 border-border" />,
    }),
    [doc],
  );

  return (
    <div className={cn("max-w-prose", className)}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeHighlight]}
        components={components as never}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
