"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";

type Props = {
  href: string;
  children: ReactNode;
};

/** Shows a faint loading overlay so taps feel acknowledged before navigation. */
export function MemoryCardLink({ href, children }: Props) {
  const [pending, setPending] = useState(false);

  return (
    <Link
      href={href}
      onClick={() => setPending(true)}
      className="relative block overflow-hidden rounded-lg border border-[var(--line)] bg-[var(--panel)] shadow-sm transition hover:border-[var(--accent)]/40"
      aria-busy={pending}
    >
      {children}
      {pending ? (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-[var(--panel)]/55 backdrop-blur-[1px]">
          <p className="text-sm font-medium tracking-wide text-[var(--muted)]">
            loading...
          </p>
        </div>
      ) : null}
    </Link>
  );
}
