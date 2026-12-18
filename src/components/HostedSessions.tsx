"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { readHostedSessions, type HostedSessionEntry } from "@/lib/hosted-sessions";

export default function HostedSessions() {
  const [sessions, setSessions] = useState<HostedSessionEntry[]>([]);

  useEffect(() => {
    setSessions(readHostedSessions());
  }, []);

  if (sessions.length === 0) return null;

  return (
    <section className="mt-10 rounded-2xl border border-amber/30 bg-surface p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-mono text-xs uppercase tracking-[0.25em] text-amber">
          Your hosted sessions
        </p>
        <span className="font-mono text-[10px] text-muted">
          Saved to this browser only · no account needed
        </span>
      </div>
      <ul className="mt-3 divide-y divide-line">
        {sessions.slice(0, 5).map((s) => (
          <li key={s.slug} className="flex flex-wrap items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
            <span className="min-w-0 flex-1 truncate font-medium text-sm">{s.title}</span>
            <div className="flex shrink-0 items-center gap-2">
              <Link
                href={`/host/e/${s.slug}/listen?key=${s.hostKey}`}
                className="rounded-lg bg-amber px-3 py-1 font-mono text-xs font-medium text-[color:var(--bg)] hover:brightness-105"
              >
                Resume listening →
              </Link>
              <Link
                href={`/host/e/${s.slug}?key=${s.hostKey}`}
                className="rounded-lg border border-line bg-surface2 px-3 py-1 font-mono text-xs text-ink hover:border-amber"
              >
                Host console
              </Link>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
