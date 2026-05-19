import type { ReactNode } from "react";
import Link from "next/link";

export function LegalPageShell({
  title,
  updated,
  children,
}: {
  title: string;
  updated: string;
  children: ReactNode;
}) {
  return (
    <section className="bg-background-primary px-6 py-16 text-text-primary sm:py-24">
      <div className="mx-auto max-w-3xl">
        <Link href="/" className="text-sm font-bold underline underline-offset-4">
          ← Starchart
        </Link>
        <p className="mt-10 text-xs font-bold uppercase tracking-[0.2em] text-text-secondary">
          Legal
        </p>
        <h1
          className="mt-3 text-4xl font-bold sm:text-5xl"
          style={{ fontFamily: "var(--font-space-grotesk), Space Grotesk, sans-serif" }}
        >
          {title}
        </h1>
        <p className="mt-3 text-sm font-medium text-text-secondary">Last updated: {updated}</p>
        <div className="mt-10 space-y-8 text-base leading-7 [&_a]:font-bold [&_a]:underline [&_a]:underline-offset-4 [&_h2]:font-bold [&_h2]:text-2xl [&_h2]:mt-10 [&_h2]:mb-3 [&_ul]:list-disc [&_ul]:pl-6 [&_li]:mt-2">
          {children}
        </div>
      </div>
    </section>
  );
}
