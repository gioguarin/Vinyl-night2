"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

/** Shown quietly at the top of a public session page only when this browser holds the host key. */
export default function HostQuickBar({ slug }: { slug: string }) {
  const [hostKey, setHostKey] = useState<string | null>(null);

  useEffect(() => {
    try {
      const k = localStorage.getItem(`vn_key_${slug}`);
      if (k) setHostKey(k);
    } catch {
      /* ignore */
    }
  }, [slug]);

  if (!hostKey) return null;

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber/35 bg-amber/10 px-4 py-2.5">
      <span className="font-mono text-xs uppercase tracking-[0.2em] text-amber">
        Host controls
      </span>
      <div className="flex flex-wrap items-center gap-2">
        <Link
          href={`/host/e/${slug}/listen?key=${hostKey}`}
          className="rounded-lg bg-amber px-3 py-1 font-mono text-xs font-medium text-[color:var(--bg)] hover:brightness-105"
        >
          Resume listening →
        </Link>
        <Link
          href={`/host/e/${slug}?key=${hostKey}`}
          className="rounded-lg border border-amber/40 bg-surface px-3 py-1 font-mono text-xs text-ink hover:border-amber"
        >
          Host console
        </Link>
      </div>
    </div>
  );
}
