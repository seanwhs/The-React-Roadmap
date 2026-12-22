import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { Menu, X, Search, Sun, Moon, BookOpen, BookMarked, Compass, Gamepad2, Library, User, Home } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { SearchDialog } from "@/components/SearchDialog";

const LINKS = [
  { to: "/", label: "Home", icon: Home, end: true },
  { to: "/books/main", label: "Book", icon: BookOpen, end: false },
  { to: "/books/workbook", label: "Workbook", icon: BookMarked, end: false },
  { to: "/tutorials", label: "Tutorials", icon: Compass, end: false },
  { to: "/game", label: "Game", icon: Gamepad2, end: false },
  { to: "/library", label: "Library", icon: Library, end: false },
  { to: "/about", label: "About", icon: User, end: false },
];

export function Navbar() {
  const [theme, setTheme] = useState<"light" | "dark">(() => (localStorage.getItem("theme") === "light" ? "light" : "dark"));
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    localStorage.setItem("theme", theme);
  }, [theme]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => setMenuOpen(false), [location.pathname]);

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border bg-background/85 backdrop-blur supports-[backdrop-filter]:bg-background/70">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-2 px-4">
        <Link to="/" className="mr-2 flex items-center gap-2 font-bold tracking-tight" aria-label="The React Roadmap home">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-sky-500 to-violet-600 text-sm text-white">RR</span>
          <span className="hidden sm:inline">The React Roadmap</span>
          <span className="sm:hidden">RR</span>
        </Link>
        <nav className="hidden items-center gap-1 md:flex" aria-label="Main navigation">
          {LINKS.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.end}
              className={({ isActive }) =>
                cn("rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground", isActive && "bg-accent text-foreground")
              }
            >
              {l.label}
            </NavLink>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1.5">
          <Button variant="ghost" size="sm" className="gap-2 text-muted-foreground" onClick={() => setSearchOpen(true)} aria-label="Search (Ctrl+K)">
            <Search aria-hidden />
            <kbd className="hidden rounded border border-border bg-muted px-1.5 text-[10px] sm:inline">Ctrl K</kbd>
          </Button>
          <Button variant="ghost" size="icon" onClick={() => setTheme(theme === "dark" ? "light" : "dark")} aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}>
            {theme === "dark" ? <Sun aria-hidden /> : <Moon aria-hidden />}
          </Button>
          <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setMenuOpen((v) => !v)} aria-label={menuOpen ? "Close menu" : "Open menu"} aria-expanded={menuOpen}>
            {menuOpen ? <X aria-hidden /> : <Menu aria-hidden />}
          </Button>
        </div>
      </div>
      {menuOpen ? (
        <nav className="border-t border-border bg-background px-4 pb-3 pt-2 md:hidden" aria-label="Mobile navigation">
          {LINKS.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.end}
              className={({ isActive }) => cn("flex items-center gap-2.5 rounded-md px-3 py-2.5 text-sm font-medium text-muted-foreground", isActive && "bg-accent text-foreground")}
            >
              <l.icon className="h-4 w-4" aria-hidden /> {l.label}
            </NavLink>
          ))}
        </nav>
      ) : null}
      <SearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
    </header>
  );
}
