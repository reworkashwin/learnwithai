import Link from "next/link";
import { Bookmark, Map, BookA, BarChart3, FlaskConical } from "lucide-react";
import { ThemeToggle } from "./ThemeToggle";
import { CommandPalette } from "@/components/navigation/CommandPalette";
import { Logo } from "./Logo";

const NAV = [
  { href: "/roadmap/", label: "Roadmap", icon: Map },
  { href: "/playground/", label: "Playground", icon: FlaskConical },
  { href: "/glossary/", label: "Glossary", icon: BookA },
  { href: "/bookmarks/", label: "Bookmarks", icon: Bookmark },
  { href: "/progress/", label: "Progress", icon: BarChart3 },
];

export function Header() {
  return (
    <header className="sticky top-0 z-40 h-14 border-b border-border bg-bg/85 backdrop-blur supports-[backdrop-filter]:bg-bg/70">
      <div className="mx-auto flex h-full max-w-[1600px] items-center gap-3 px-4 sm:px-6">
        <Link href="/" className="no-prose flex items-center gap-2 font-semibold tracking-tight" aria-label="Beyond Java home">
          <Logo />
          <span className="hidden sm:inline">Beyond Java</span>
        </Link>
        <nav aria-label="Primary" className="ml-4 hidden items-center gap-1 md:flex">
          {NAV.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              className="rounded-md px-2.5 py-1.5 text-sm text-muted transition-colors hover:bg-surface-2 hover:text-fg"
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1.5">
          <CommandPalette />
          <nav aria-label="Primary (compact)" className="flex items-center md:hidden">
            {NAV.map(({ href, label, icon: Icon }) => (
              <Link key={href} href={href} aria-label={label} className="rounded-md p-2 text-muted hover:bg-surface-2 hover:text-fg">
                <Icon className="size-4" />
              </Link>
            ))}
          </nav>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
