"use client";

import type { TrackView } from "./NowPlayingCard";
import CopyButton from "./CopyButton";

function buildBulletList(tracks: TrackView[]): string {
  return tracks
    .map((t) => `• ${t.title} — ${t.artist}${t.album ? ` (${t.album})` : ""}`)
    .join("\n");
}

function buildM3u(title: string, tracks: TrackView[]): string {
  const lines = ["#EXTM3U", `#PLAYLIST:${title}`];
  for (const t of tracks) {
    lines.push(`#EXTINF:-1,${t.artist} - ${t.title}`);
    lines.push(`${t.artist} - ${t.title}`);
  }
  return lines.join("\n") + "\n";
}

export default function SetlistActions({
  title,
  slug,
  tracks,
  playlistUrl,
}: {
  title: string;
  slug: string;
  tracks: TrackView[];
  playlistUrl?: string | null;
}) {
  if (tracks.length === 0) return null;

  const bullets = buildBulletList(tracks);

  const downloadM3u = () => {
    const content = buildM3u(title, tracks);
    const blob = new Blob([content], { type: "audio/x-mpegurl" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${slug}.m3u`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <CopyButton text={bullets} label="Copy bullet list" />
      <button
        type="button"
        onClick={downloadM3u}
        className="rounded-lg border border-line bg-surface2 px-3 py-1.5 font-mono text-xs text-ink transition hover:border-amber"
      >
        Download .m3u
      </button>
      {playlistUrl && (
        <a
          href={playlistUrl}
          target="_blank"
          rel="noreferrer"
          className="rounded-lg bg-amber px-3 py-1.5 font-mono text-xs font-medium text-[color:var(--bg)]"
        >
          Open playlist ↗
        </a>
      )}
    </div>
  );
}
