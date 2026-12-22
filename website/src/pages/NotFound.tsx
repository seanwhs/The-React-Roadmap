import { Link } from "react-router-dom";
import { Compass, Gamepad2, Home as HomeIcon, Library } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePageTitle } from "@/lib/hooks";

export default function NotFound() {
  usePageTitle("Page not found");
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center gap-4 px-4 py-24 text-center">
      <p className="text-7xl font-extrabold text-primary">404</p>
      <h1 className="text-2xl font-bold">This route did not commit</h1>
      <p className="text-muted-foreground">The page you asked for does not exist in the roadmap. Try one of these instead:</p>
      <div className="flex flex-wrap justify-center gap-3">
        <Button asChild><Link to="/"><HomeIcon aria-hidden /> Home</Link></Button>
        <Button asChild variant="outline"><Link to="/books/main"><Compass aria-hidden /> The Book</Link></Button>
        <Button asChild variant="outline"><Link to="/tutorials">Tutorials</Link></Button>
        <Button asChild variant="outline"><Link to="/game"><Gamepad2 aria-hidden /> Commit Run</Link></Button>
        <Button asChild variant="ghost"><Link to="/library"><Library aria-hidden /> Library</Link></Button>
      </div>
    </div>
  );
}
