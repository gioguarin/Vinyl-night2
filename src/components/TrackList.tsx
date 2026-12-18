"use client";

import type { TrackView } from "./NowPlayingCard";
import type { UserVote } from "@/lib/hosted-sessions";

function timeOf(t: string | Date, timeZone?: string) {
  return new Date(t).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", timeZone });
}

function fmtConfidence(confidence?: number | null): string | null {
  if (confidence == null || !Number.isFinite(confidence)) return null;
  const pct = confidence <= 1 ? Math.round(confidence * 100) : Math.round(confidence);
  return `${Math.max(0, Math.min(100, pct))}%`;
}

/** Set log: mono timestamps carry real information (when each record dropped). */
export default function TrackList({
  tracks,
  emptyText = "Nothing recognized yet.",
  timeZone,
  userVotes,
  onVote,
}: {
  tracks: TrackView[];
  emptyText?: string;
  /** Fix the timestamps to one zone (static demo); default is the renderer's zone. */
  timeZone?: string;
  userVotes?: Record<string, UserVote>;
  onVote?: (trackId: string, nextVote: UserVote | null) => void;
}) {
  if (tracks.length === 0) {
    return <p className="text-sm text-muted">{emptyText}</p>;
  }
  return (
    <ol className="divide-y divide-line rounded-2xl border border-line bg-surface">
      {tracks.map((t, i) => {
        const conf = fmtConfidence(t.confidence);
        const myVote = userVotes?.[t.id] ?? null;
        const upvotes = t.upvotes ?? 0;
        const downvotes = t.downvotes ?? 0;
        return (
          <li key={t.id} className="flex items-center gap-3 px-4 py-3">
            <span className="w-7 shrink-0 font-mono text-xs text-muted">
              {String(i + 1).padStart(2, "0")}
            </span>
            {t.artworkUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={t.artworkUrl}
                alt=""
                width={32}
                height={32}
                className="h-8 w-8 shrink-0 rounded object-cover"
              />
            )}
            <span className="min-w-0 flex-1">
              <span className="font-medium">{t.title}</span>
              <span className="text-muted"> — {t.artist}</span>
            </span>
            {conf && (
              <span className="hidden shrink-0 font-mono text-[11px] text-amber/80 sm:inline">
                {conf}
              </span>
            )}
            {onVote && (
              <span className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => onVote(t.id, myVote === "up" ? null : "up")}
                  aria-label={`Thumbs up ${t.title}`}
                  aria-pressed={myVote === "up"}
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[11px] transition ${
                    myVote === "up"
                      ? "border-amber bg-amber/20 text-amber"
                      : "border-line bg-surface2 text-muted hover:border-amber/60 hover:text-ink"
                  }`}
                >
                  <span aria-hidden="true">👍</span>
                  <span>{upvotes}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onVote(t.id, myVote === "down" ? null : "down")}
                  aria-label={`Thumbs down ${t.title}`}
                  aria-pressed={myVote === "down"}
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[11px] transition ${
                    myVote === "down"
                      ? "border-labelred bg-labelred/20 text-labelred"
                      : "border-line bg-surface2 text-muted hover:border-labelred/60 hover:text-ink"
                  }`}
                >
                  <span aria-hidden="true">👎</span>
                  <span>{downvotes}</span>
                </button>
              </span>
            )}
            <span className="shrink-0 font-mono text-xs text-muted">
              {timeOf(t.recognizedAt, timeZone)}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
