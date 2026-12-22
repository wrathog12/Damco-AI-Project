"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { AudioLines, ListChecks, UserRound } from "lucide-react";
import { useSession } from "../providers";
import LanguageSwitcher from "./LanguageSwitcher";
import Logo from "./Logo";
import QuotaPill from "./QuotaPill";
import { cn } from "@/lib/cn";

const NAV = [
  { href: "/", label: "Assistant", icon: AudioLines },
  { href: "/schemes", label: "My schemes", icon: ListChecks },
  { href: "/profile", label: "My details", icon: UserRound },
] as const;

/** Exact match for the root, prefix match elsewhere — otherwise "/" is active
 *  on every page. */
function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

export default function SiteHeader() {
  const pathname = usePathname();
  const { authenticated, ready } = useSession();
  const headerRef = useRef<HTMLElement>(null);
  const navRef = useRef<HTMLElement>(null);

  // Publish the real heights as CSS variables (`--header-h`, `--mobile-nav-h`),
  // so a full-screen page can size itself exactly instead of guessing: the
  // header's height changes with font loading, zoom and the sign-in button.
  useEffect(() => {
    const root = document.documentElement;
    const observer = new ResizeObserver(() => {
      const header = headerRef.current?.getBoundingClientRect().height ?? 0;
      const nav = navRef.current?.getBoundingClientRect().height ?? 0;
      root.style.setProperty("--header-h", `${header}px`);
      root.style.setProperty("--mobile-nav-h", `${nav}px`);
    });
    if (headerRef.current) observer.observe(headerRef.current);
    if (navRef.current) observer.observe(navRef.current);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <header ref={headerRef} className="sticky top-0 z-40 border-b border-line/60 bg-canvas/70 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2.5 sm:px-6">
          <Link
            href="/"
            className="group flex shrink-0 items-center rounded-xl py-1 pr-2"
            aria-label="Bhasha, home"
          >
            <Logo />
          </Link>

          <nav aria-label="Main" className="hidden md:flex md:items-center md:gap-1">
            {NAV.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                aria-current={isActive(pathname, href) ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center rounded-xl px-3.5 font-semibold transition-colors",
                  isActive(pathname, href)
                    ? "bg-primary-soft text-primary"
                    : "text-ink-muted hover:bg-surface-2 hover:text-ink",
                )}
              >
                {label}
              </Link>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <QuotaPill />
            <LanguageSwitcher compact />
            {/* A link, not a `<Button>` wrapping one: `button > a` is invalid
                markup and gives the row two focus stops for one action. */}
            {ready && !authenticated && (
              <Link
                href="/login"
                className={cn(
                  "hidden min-h-11 items-center rounded-xl bg-primary px-4 font-semibold",
                  "text-on-primary shadow-card transition-colors hover:bg-primary-hover sm:inline-flex",
                )}
              >
                Sign in
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Mobile navigation as a bottom bar. This audience is overwhelmingly on a
          phone held in one hand, where the top of the screen is the hardest place
          to reach — and a hamburger hides the two surfaces (eligible schemes, my
          details) that are the reason to sign in at all. */}
      <nav
        ref={navRef}
        aria-label="Main"
        className={cn(
          "fixed inset-x-0 bottom-0 z-40 border-t border-line bg-canvas/95 backdrop-blur-xl md:hidden",
          "pb-[env(safe-area-inset-bottom)]",
        )}
      >
        <ul className="mx-auto flex max-w-md">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = isActive(pathname, href);
            return (
              <li key={href} className="flex-1">
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex min-h-14 flex-col items-center justify-center gap-0.5 px-2 py-1.5",
                    active ? "text-primary" : "text-ink-subtle",
                  )}
                >
                  <Icon aria-hidden className="size-[1.35rem]" />
                  <span className="text-[0.75rem] font-semibold">{label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
