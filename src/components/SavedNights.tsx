"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { SavedNightItem } from "./FollowNightCard";

export default function SavedNights() {
  const [items, setItems] = useState<SavedNightItem[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("vn_saved_nights");
      if (raw) setItems(JSON.parse(raw) as SavedNightItem[]);
    } catch {
      /* ignore */
    }
  }, []);

  if (items.length === 0) return null;

  return (
    <section className="mt-12">
      <p className="mb-3 font-mono text-xs uppercase tracking-[0.25em] text-amber">
        Saved nights
      </p>
      <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
        {items.map((item) => (
          <li key={item.slug}>
            <Link
              href={`/e/${item.slug}`}
              className="flex items-baseline justify-between gap-4 px-5 py-3.5 hover:bg-surface2"
            >
              <span className="min-w-0 flex-1">
                <span className="font-medium">{item.title}</span>
                {item.venue && <span className="text-muted"> · {item.venue}</span>}
              </span>
              <span className="font-mono text-xs text-amber">Open →</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
