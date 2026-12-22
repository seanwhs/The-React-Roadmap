import { lazy, Suspense } from "react";
import { Routes, Route, Link } from "react-router-dom";
import { Navbar } from "@/components/Navbar";
import { ScrollToTop } from "@/components/ScrollToTop";
import { Loading } from "@/components/Async";
import Home from "@/pages/Home";
import BookReader from "@/pages/BookReader";
import WorkbookReader from "@/pages/WorkbookReader";
import Tutorials from "@/pages/Tutorials";
import TutorialReader from "@/pages/TutorialReader";
import Library from "@/pages/Library";
import About from "@/pages/About";
import NotFound from "@/pages/NotFound";

const Game = lazy(() => import("@/pages/Game"));

function Footer() {
  return (
    <footer className="border-t border-border bg-card/50">
      <div className="mx-auto max-w-7xl px-4 py-8 text-sm text-muted-foreground">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-semibold text-foreground">The React Roadmap — Draft Edition</p>
            <p>By Sean Wong · Enterprise Architect · ACTA-Certified Technical Trainer</p>
          </div>
          <nav className="flex flex-wrap gap-4" aria-label="Footer">
            <Link to="/books/main" className="hover:text-foreground">Read the Book</Link>
            <Link to="/books/workbook" className="hover:text-foreground">Workbook</Link>
            <Link to="/game" className="hover:text-foreground">Commit Run</Link>
          </nav>
        </div>
        <p className="mt-4 text-xs">
          TaskTracker, WordSeek, Country Explorer and DevDeals are fictional teaching projects built inside the book and workbook exercises.
        </p>
      </div>
    </footer>
  );
}

export default function App() {
  return (
    <div className="flex min-h-screen flex-col">
      <ScrollToTop />
      <Navbar />
      <main className="flex-1">
        <Suspense fallback={<Loading label="Loading the 3D engine…" />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/books/main" element={<BookReader />} />
            <Route path="/books/main/:chId" element={<BookReader />} />
            <Route path="/books/workbook" element={<WorkbookReader />} />
            <Route path="/books/workbook/:section" element={<WorkbookReader />} />
            <Route path="/tutorials" element={<Tutorials />} />
            <Route path="/tutorials/:file" element={<TutorialReader />} />
            <Route path="/game" element={<Game />} />
            <Route path="/library" element={<Library />} />
            <Route path="/about" element={<About />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
