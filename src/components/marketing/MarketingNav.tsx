"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Sparkles } from "lucide-react";

const navLinks = [
  { href: "/features", label: "Features" },
  { href: "/about", label: "About" },
  { href: "/pricing", label: "Pricing" },
  { href: "/admin", label: "Open app", isApp: true },
];

export function MarketingNav() {
  const pathname = usePathname();

  return (
    <header className="border-b-4 border-border-black bg-background-primary">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2 group flex-shrink-0">
          <Sparkles
            className="w-5 h-5 text-text-primary fill-accent-yellow"
            strokeWidth={2.5}
          />
          <span
            className="text-lg font-bold text-text-primary hidden sm:inline"
            style={{
              fontFamily:
                "var(--font-space-grotesk), Space Grotesk, sans-serif",
            }}
          >
            STARCHART
          </span>
        </Link>

        <nav className="flex items-center gap-0.5 sm:gap-1">
          {navLinks.map(({ href, label, isApp }) => {
            if (isApp) {
              return (
                <Link
                  key={href}
                  href={href}
                  className="ml-1 px-3 py-2 text-sm font-bold border-2 border-border-black bg-accent-yellow text-text-primary shadow-[2px_2px_0px_0px_#0A0A0A] transition-all hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-none sm:ml-2 sm:px-4"
                >
                  {label}
                </Link>
              );
            }
            const isActive = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                className={`px-3 py-2 text-sm font-bold border-2 transition-all sm:px-4 ${
                  isActive
                    ? "bg-border-black text-background-primary border-border-black"
                    : "bg-background-primary text-text-primary border-transparent hover:border-border-black hover:bg-accent-yellow"
                }`}
              >
                {label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
