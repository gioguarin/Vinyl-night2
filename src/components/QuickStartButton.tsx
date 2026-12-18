"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { rememberHostedSession } from "@/lib/hosted-sessions";

export default function QuickStartButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const startQuick = async () => {
    if (busy) return;
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quick: true }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Could not start session");
      if (json.event?.slug && json.hostKey) {
        rememberHostedSession({
          slug: json.event.slug,
          title: json.event.title ?? "Listening Session",
          hostKey: json.hostKey,
        });
      }
      router.push(json.listenUrl ?? `/host/e/${json.event.slug}/listen?key=${json.hostKey}`);
    } catch (e) {
      setErr(String(e instanceof Error ? e.message : e));
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col items-start gap-1.5">
      <button
        type="button"
        onClick={startQuick}
        disabled={busy}
        className="rounded-lg bg-amber px-4 py-2 text-sm font-medium text-[color:var(--bg)] transition hover:brightness-105 disabled:opacity-60"
      >
        {busy ? "Dropping needle…" : "Drop the needle"}
      </button>
      {err && <span className="font-mono text-xs text-labelred">{err}</span>}
    </div>
  );
}
