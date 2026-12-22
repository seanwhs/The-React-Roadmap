# Lab 8 · Country Explorer: the URL Takes the Wheel

This lab builds **Chapter 12 · Routing: the URL Is the Original Global State** as real software: Country Explorer, five countries, one URL per screen. You will assemble the seed data, a nested layout route, a detail route driven by `useParams`, a search string living in the URL via `useSearchParams`, and a catch-all 404 that tells the truth. Then you will prove the chapter's verify goal — every screen survives a hard refresh and a pasted link — and break the app twice on purpose: once for a crash you can read, once for a silent lie about base paths.

## The Target

A Vite app named `country-explorer` with these routes, all reachable by typing or pasting the URL directly:

- `/` — a home screen with one honest link.
- `/countries` — the list, filtered live by `?search=`. The filter is *in the URL*, so a filtered view is a pasteable link and the back button is a first-class citizen.
- `/countries/:code` — one country's facts from the route param; an unknown code shows a "route exists, record does not" screen, not a crash.
- Anything else — the catch-all NotFound screen, printing the offending path.
- One shared layout (`src/layouts/RootLayout.tsx`) rendering header and nav once, with `<Outlet />` filling the middle.

Plus the deployment awareness that separates a toy from production-grade: the bundler's **base** and the router's **basename** wired to the same source, so the app works under `/explorer/` in a preview server the way it will on a real host.

## The Concept

Four questions from Chapter 12:

- **What** is client-side routing? A component swap driven by the URL — the one piece of app truth the user can read, edit, bookmark, and share.
- **Why** route at all? Screen-as-state dies on refresh and cannot be pasted into a message. The URL takes the wheel and the app becomes addressable, like every page of the web.
- **When** params vs. search strings? A **path param** (`/countries/:code`) names a *thing* — one record, one identity. A **search string** (`?search=cr`) names a *lens* — how you are looking at a list. Identities in the path, lenses in the query.
- **How** does React Router v7 do it? A route table handed to `createBrowserRouter`, a `RouterProvider` supplying router context, `<Outlet />` as the socket child routes plug into, and hooks (`useParams`, `useSearchParams`, `useLocation`) that read the URL from context.

The base path is the concept everyone skips and everyone needs once: a deployed app often does not live at `/` of its domain. Two agreements must match that reality — the **bundler's base** (`base` in `vite.config.ts`, deciding where assets load from and what `import.meta.env.BASE_URL` says) and the **router's basename** (deciding how URLs are matched). Local dev hides the mismatch because both default to `/` — exactly why you rehearse it here.

![Diagram: the routing map — one table, nested layouts, params and search strings](assets/d-routing-map.png)

## Time & Prerequisites

Honest estimate: **40–45 minutes**, the last ten being the deployment dry-run; budget 60 the first time.

You need:

- Node.js 22 LTS and the Vite `react-ts` template (Lab 1's workbench).
- React Router v7 installed: `npm install react-router` (in v7 everything imports from `"react-router"` — there is no separate `react-router-dom` import).
- Chapters 6–8 behind you: controlled inputs, effects, one-way flow.
- No real network — the country data is a local module.

## The Work

### Step 1 · Scaffold and install

```bash
npm create vite@latest country-explorer -- --template react-ts
cd country-explorer
npm install
npm install react-router
npm run dev
```

Delete the demo `src/App.css` import from `src/App.tsx` — you will replace that file in Step 5.

### Step 2 · The seed data, exactly canonical

```ts
// src/data/countries.ts — the canonical Country schema and seed
export type Country = {
  code: string;
  name: string;
  region: string;
  capital: string;
  population: number;
};

export const countries: Country[] = [
  { code: "SG", name: "Singapore", region: "Asia", capital: "Singapore", population: 5685807 },
  { code: "JP", name: "Japan", region: "Asia", capital: "Tokyo", population: 125800000 },
  { code: "BR", name: "Brazil", region: "South America", capital: "Brasilia", population: 212600000 },
  { code: "KE", name: "Kenya", region: "Africa", capital: "Nairobi", population: 53770000 },
  { code: "DE", name: "Germany", region: "Europe", capital: "Berlin", population: 83200000 },
];
```

### Step 3 · The nested layout

```tsx
// src/layouts/RootLayout.tsx — chrome once, children via Outlet
import { NavLink, Outlet } from "react-router";

export default function RootLayout() {
  return (
    <div className="app">
      <header className="app-header">
        <h1>Country Explorer</h1>
        <nav>
          <NavLink
            to="/countries"
            className={({ isActive }) =>
              isActive ? "nav-link nav-active" : "nav-link"
            }
          >
            Countries
          </NavLink>
        </nav>
      </header>
      <main>
        {/* The matched child route renders here — or nowhere, if you forget me. */}
        <Outlet />
      </main>
    </div>
  );
}
```

`NavLink` is the active-aware cousin of `Link`: its `className` callback receives the current match state. The layout renders on every route; the matched child fills the `<Outlet />`.

### Step 4 · The three pages

```tsx
// src/pages/HomePage.tsx
import { Link } from "react-router";

export default function HomePage() {
  return (
    <section className="page">
      <h2>Welcome to Country Explorer</h2>
      <p>Five countries, one URL each. Every screen you reach is a link you can paste.</p>
      <Link to="/countries" className="cta">
        Browse countries
      </Link>
    </section>
  );
}
```

```tsx
// src/pages/CountriesPage.tsx — the lens lives in the URL
import { Link, useSearchParams } from "react-router";
import { countries } from "../data/countries";

export default function CountriesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const search = (searchParams.get("search") ?? "").trim();

  const visible = countries.filter((c) => {
    if (search.length === 0) return true;
    const needle = search.toLowerCase();
    return (
      c.name.toLowerCase().includes(needle) ||
      c.region.toLowerCase().includes(needle) ||
      c.capital.toLowerCase().includes(needle)
    );
  });

  return (
    <section className="page">
      <h2>Countries</h2>
      <input
        type="search"
        aria-label="Filter countries"
        value={search}
        onChange={(e) =>
          // replace: true — typing is one lens, not fifty history entries.
          setSearchParams(e.target.value ? { search: e.target.value } : {}, {
            replace: true,
          })
        }
      />
      {visible.length === 0 ? (
        <p className="empty">
          No country matches "{search}". Clear the search and try another word.
        </p>
      ) : (
        <ul className="country-list">
          {visible.map((c) => (
            <li key={c.code}>
              <Link to={`/countries/${c.code}`} className="country-link">
                <span className="country-name">{c.name}</span>
                <span className="country-meta">
                  {c.region} · {c.capital}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
```

```tsx
// src/pages/CountryDetailPage.tsx — one identity, one record
import { Link, useParams } from "react-router";
import { countries } from "../data/countries";

export default function CountryDetailPage() {
  const { code } = useParams<{ code: string }>();
  const country = countries.find((c) => c.code === code);

  if (!country) {
    // The route exists; the record does not. A data miss is not a 404 route.
    return (
      <section className="page">
        <h2>Unknown country code "{code}"</h2>
        <p>Check the code in the URL, or go back to the list.</p>
        <Link to="/countries" className="back-link">
          Back to countries
        </Link>
      </section>
    );
  }

  return (
    <section className="page">
      <h2>{country.name}</h2>
      <dl className="facts">
        <div>
          <dt>Code</dt>
          <dd>{country.code}</dd>
        </div>
        <div>
          <dt>Region</dt>
          <dd>{country.region}</dd>
        </div>
        <div>
          <dt>Capital</dt>
          <dd>{country.capital}</dd>
        </div>
        <div>
          <dt>Population</dt>
          <dd>{country.population.toLocaleString("en-SG")}</dd>
        </div>
      </dl>
      <Link to="/countries" className="back-link">
        Back to countries
      </Link>
    </section>
  );
}
```

```tsx
// src/pages/NotFoundPage.tsx — the 404 that tells the truth
import { Link, useLocation } from "react-router";

export default function NotFoundPage() {
  const { pathname } = useLocation();
  return (
    <section className="page">
      <h2>404 · No route answers to {pathname}</h2>
      <p>The URL is the truth, and this URL matches nothing.</p>
      <Link to="/countries" className="back-link">
        Back to countries
      </Link>
    </section>
  );
}
```

### Step 5 · The route table

Replace `src/App.tsx` with a shim and put the router in `src/main.tsx`:

```tsx
// src/App.tsx — the router owns the screen; App is just a shim
export default function App() {
  return null;
}
```

```tsx
// src/main.tsx — the route table is the app's address book
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router";
import RootLayout from "./layouts/RootLayout";
import HomePage from "./pages/HomePage";
import CountriesPage from "./pages/CountriesPage";
import CountryDetailPage from "./pages/CountryDetailPage";
import NotFoundPage from "./pages/NotFoundPage";

const router = createBrowserRouter([
  {
    path: "/",
    element: <RootLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: "countries", element: <CountriesPage /> },
      { path: "countries/:code", element: <CountryDetailPage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
```

```css
/* src/index.css — append to the Vite starter */
.nav-active { font-weight: 700; text-decoration: underline; }
.country-list { list-style: none; padding: 0; display: grid; gap: 0.5rem; }
.country-link { display: flex; gap: 1rem; justify-content: space-between; padding: 0.5rem 1rem; border: 1px solid #ddd; border-radius: 8px; text-decoration: none; color: inherit; }
.facts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.75rem; }
.empty, .compact-note { font-style: italic; }
```

Verify in dev: click Home → Countries → Japan; type "a" and watch the list narrow to Brazil, Japan, Kenya; visit `/countries/XX` for the data-miss screen; visit `/nope` for the catch-all.

### Step 6 · Prove it: hard refresh and pasted links

1. On `/countries/JP`, press **F5**. The dev server serves `index.html` for any path — the page comes back, Japan on top.
2. Copy the URL, open a **new incognito window**, paste, hit Enter. Japan again — state that outlives the session.
3. Type "br" in the search box; the URL reads `/countries?search=br`; refresh — Brazil alone. The lens survives too.

> [!IMPORTANT]
> This works in `npm run dev` because the Vite dev server has SPA fallback built in: any unknown path returns `index.html` and React Router matches from there. A static host does **not** do this for you — that is Step 8's lesson.

### Step 7 · Break It: hooks without their context

Someone tidies `src/main.tsx` and "removes the middleman":

```tsx
// BREAK IT — src/main.tsx, the render line becomes:
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RootLayout />
  </StrictMode>,
);
```

The page paints the header, then the console erupts:

```text
Uncaught Error: useHref() may be used only in the context of a <Router> component.
    at invariant (react-router.js)
    at useHref (react-router.js)
    at NavLink (react-router.js)
```

Read the stack bottom-up (Chapter 17's habit): `NavLink` asked for its `href`, and router hooks can only answer from context that `RouterProvider` supplies. Fix by restoring `<RouterProvider router={router} />`. The rule sticks better for having crashed once: **router hooks are not global utilities; they are context readers**.

### Step 8 · Break It: the base-path lie, then the fix

Rehearse deployment. In `vite.config.ts`, set a base as if the app were deployed under a sub-path, then build and preview:

```ts
// vite.config.ts — base is the bundler's agreement about WHERE the app lives
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  base: "/explorer/",
  plugins: [react()],
});
```

```bash
npm run build
npm run preview
```

Open `http://localhost:4173/explorer/` — the home page paints. Click **Countries**: the URL bar says `/explorer/countries` but the page shows **404 · No route answers to /explorer/countries**. Hard refresh `/explorer/countries/SG`: still 404. The console is completely silent. This break speaks only through the UI, and it is the most common deployment bug in the React world: local dev (base `/`) hid the mismatch, and now the router matches `/explorer/countries` against routes defined at `/countries`, so everything falls into the catch-all.

The one-line fix makes the bundler the single source of truth for where the app lives:

```tsx
// src/main.tsx — the router agrees with the bundler, whatever it says
const router = createBrowserRouter(
  [
    {
      path: "/",
      element: <RootLayout />,
      children: [
        { index: true, element: <HomePage /> },
        { path: "countries", element: <CountriesPage /> },
        { path: "countries/:code", element: <CountryDetailPage /> },
        { path: "*", element: <NotFoundPage /> },
      ],
    },
  ],
  // basename: strip the deployment prefix before matching routes.
  { basename: import.meta.env.BASE_URL },
);
```

`import.meta.env.BASE_URL` is Vite's own record of `base` — `"/explorer/"` here, `"/"` in dev. The router no longer *knows* the deployment; it *inherits* it. Rebuild, re-preview, click and refresh: home, list, detail, catch-all — all correct under `/explorer/`. Say the lesson out loud: **the bundler's base and the router's basename are two agreements about one fact, wired to the same source**.

## Checklist

- [ ] `src/data/countries.ts` holds the canonical five seeds under the exact `Country` schema.
- [ ] The route table nests all four screens under `RootLayout`, and `<Outlet />` renders each of them.
- [ ] `/countries?search=br` filters the list; the filter is in the URL; typing uses `replace: true` so history is not littered with half-typed states.
- [ ] `/countries/:code` renders facts via `useParams`, and an unknown code shows the data-miss screen instead of crashing.
- [ ] `/nope` lands on the catch-all, which prints the offending path.
- [ ] Hard refresh works on every route in dev, and a pasted URL opens the same screen in an incognito window.
- [ ] You crashed the app with a bare `<RootLayout />`, read the `useHref` stack bottom-up, and fixed it with `RouterProvider`.
- [ ] The preview build at base `/explorer/` showed 404s until `basename: import.meta.env.BASE_URL` was added — and you can explain why dev never showed the bug.

## Debugging Challenge

You deploy Country Explorer to a host serving it under a project sub-path: `https://you.example.com/explorer/`. The report:

> The landing page works when I click around, and in-app links navigate fine. But every time I **refresh** on a country detail page — or paste `/explorer/countries/KE` into a new tab — I get the server's 404 page, the ugly kind, with the host's logo. Not our styled NotFound screen: the *server's* one. In dev everything was perfect.

You confirm `vite.config.ts` has `base: "/explorer/"` and `createBrowserRouter` has `basename: import.meta.env.BASE_URL`. Diagnose before reading the Answer Key. Three questions: Why do in-app clicks work but refreshes fail? Why is the failure page the *server's* 404 and not the app's catch-all? Which layer holds the missing agreement — bundler, router, or server? Name the exact missing piece and its one-line fix.

## Stretch Goals

1. **Regions as a second lens.** Add `?region=Asia` via a `<select>`, composing with `?search=ja`. Decide deliberately which lens uses `replace: true` and justify it in a comment.
2. **Sort in the URL.** Add `?sort=population` (asc/desc) applied before rendering — every sorted view becomes a pasteable link.
3. **Hash for free state.** Give the detail page an `#population` anchor, read `useLocation().hash`, and render a "jump to facts" link when present.

## Self-Assessment

| Score | What it looks like |
| --- | --- |
| 1 | Routes render, but I cannot say why a refresh works in dev, and I have never pasted a link to test. |
| 2 | All four screens work in dev; the deploy dry-run breaks and I fix it by trial and error. |
| 3 | Every screen survives refresh and paste in dev *and* in the preview build; I can say what basename does. |
| 4 | I can distinguish param vs. search string, choose `replace` deliberately, and diagnose the sub-path 404 from symptoms alone. |
| 5 | I can teach the two-agreements model (bundler base, router basename, server fallback) and the order I check them when a deployed route breaks. |

## Answer Key

### Debugging Challenge — diagnosis and fix

**Diagnosis.** Three agreements must all hold for a deployed SPA: the **bundler's base** (where `index.html` says its assets live), the **router's basename** (how URLs are matched), and the **server's fallback** (what the host serves for a path it has no file for). You verified the first two — they are correct, which is why in-app clicks work: clicking is client-side navigation, no server involved. The failing case is the *first paint from the server*: a refresh or pasted link asks the server for `/explorer/countries/KE`. A static host looks for a file at `explorer/countries/KE`, finds none, and answers with its 404. That is why the failure page is the **server's** 404, not your styled catch-all: React Router never ran, because the server never delivered `index.html`. The missing agreement is the **server-side SPA fallback** — "for any path I have no file for, serve `index.html`." The one-line fix, per host:

- **Hosts with rewrite rules** — serve `index.html` for unknown paths: Netlify's `public/_redirects` with `/*  /index.html  200`; Vercel's `vercel.json` rewrite; Nginx's `try_files $uri /index.html;`.
- **GitHub Pages** (no rewrite rules) — ship a `404.html` that is a copy of `index.html`; GitHub Pages serves it for unknown paths, the SPA boots, and the router takes over from the real URL. Lab 12 and Chapter 24 wire this into the build script.

After the fallback is in, the deep refresh delivers `index.html`, the app boots, the router reads `/explorer/countries/KE`, strips the basename, and matches `countries/:code` — Kenya, from a cold start. General rule: in-app clicks test the router; refreshes and pasted links test the server's fallback too — a deployment is not verified until a stranger pastes a URL into a fresh tab and gets the screen.

### Why the catch-all did not catch the challenge

The `{ path: "*" }` route matches *requests the router sees*. When the server answers a refresh with its own 404, there is no request for the router to match — the app never loaded. This is the line between a **routing miss** (your catch-all renders) and a **server miss** (the host's 404 renders). The fingerprint — host-branded 404 on refresh, styled app on clicks — is worth memorizing: it saves ten minutes of blaming the router for the server's crime.

### Step 8's silent break, explained

Why no console output? Nothing crashed. React Router matched `/explorer/countries` against the table, found only the catch-all, and rendered it faithfully — the app was working exactly as programmed; the program's idea of where it lives was wrong. Crashes print; wrong agreements do not. So on a real deployment, check the URL bar's *shape* (does the path carry a prefix the routes don't know?) before touching code. The diagnosis order for a deployed 404: server fallback first (was `index.html` served at all?), then basename (did the router strip the prefix?), then the catch-all's honesty (is the printed path what the user typed?).

### Why `{ index: true }` and not `path: "/"`

Inside the layout's `children`, `{ index: true }` means "this element renders when the URL exactly matches the parent's path" — a default parameter for the layout's socket. Writing `path: "/"` there instead would match *any* URL starting at root and shadow the siblings. Index routes exist precisely so the socket has a default plug.
