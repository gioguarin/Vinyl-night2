"use client";

import { useEffect, useState } from "react";

export interface SavedNightItem {
  slug: string;
  title: string;
  venue?: string | null;
  savedAt: string;
}

const STORAGE_KEY = "vn_saved_nights";

function readSaved(): SavedNightItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as SavedNightItem[]) : [];
  } catch {
    return [];
  }
}

export default function FollowNightCard({
  slug,
  title,
  venue,
}: {
  eventId?: string;
  slug: string;
  title: string;
  venue?: string | null;
  initialCount?: number;
  status?: string;
}) {
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setSaved(readSaved().some((x) => x.slug === slug));
  }, [slug]);

  const toggleSave = () => {
    const current = readSaved();
    if (current.some((x) => x.slug === slug)) {
      const next = current.filter((x) => x.slug !== slug);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      setSaved(false);
    } else {
      const next: SavedNightItem[] = [
        { slug, title, venue: venue ?? null, savedAt: new Date().toISOString() },
        ...current,
      ].slice(0, 30);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      setSaved(true);
    }
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-5 py-4">
      <div>
        <p className="font-mono text-xs uppercase tracking-[0.25em] text-amber">
          Save this night
        </p>
        <p className="mt-0.5 text-sm text-muted">
          Bookmark this setlist locally so you can pull it back up anytime.
        </p>
      </div>
      <button
        type="button"
        onClick={toggleSave}
        className={`rounded-lg border px-3 py-1.5 font-mono text-xs transition ${
          saved
            ? "border-amber bg-amber/15 text-amber"
            : "border-line bg-surface2 text-ink hover:border-amber"
        }`}
      >
        {saved ? "★ Saved for later" : "☆ Save for later"}
      </button>
    </div>
  );
}
