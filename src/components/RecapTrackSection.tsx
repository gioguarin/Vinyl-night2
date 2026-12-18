"use client";

import { useEffect, useState } from "react";
import type { TrackView } from "./NowPlayingCard";
import TrackList from "./TrackList";
import SetlistActions from "./SetlistActions";
import { readTrackVotes, writeTrackVote, type UserVote } from "@/lib/hosted-sessions";

export default function RecapTrackSection({
  title,
  slug,
  playlistUrl,
  initialTracks,
}: {
  title: string;
  slug: string;
  playlistUrl?: string | null;
  initialTracks: TrackView[];
}) {
  const [tracks, setTracks] = useState<TrackView[]>(initialTracks);
  const [votes, setVotes] = useState<Record<string, UserVote>>({});

  useEffect(() => {
    setVotes(readTrackVotes());
  }, []);

  const handleVote = async (trackId: string, nextVote: UserVote | null) => {
    const prevVote = votes[trackId] ?? null;
    setVotes((curr) => {
      const copy = { ...curr };
      if (nextVote) copy[trackId] = nextVote;
      else delete copy[trackId];
      return copy;
    });
    writeTrackVote(trackId, nextVote);

    setTracks((curr) =>
      curr.map((t) => {
        if (t.id !== trackId) return t;
        let up = t.upvotes ?? 0;
        let down = t.downvotes ?? 0;
        if (prevVote === "up") up = Math.max(0, up - 1);
        if (prevVote === "down") down = Math.max(0, down - 1);
        if (nextVote === "up") up += 1;
        if (nextVote === "down") down += 1;
        return { ...t, upvotes: up, downvotes: down };
      })
    );

    try {
      const res = await fetch(`/api/tracks/${trackId}/rate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vote: nextVote, prev: prevVote }),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.track) {
          setTracks((curr) => curr.map((t) => (t.id === trackId ? { ...t, ...json.track } : t)));
        }
      }
    } catch {
      /* ignore transient error */
    }
  };

  return (
    <section className="mt-10 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-mono text-xs uppercase tracking-[0.25em] text-muted">
          Set log · {tracks.length} {tracks.length === 1 ? "record" : "records"}
        </p>
        <SetlistActions title={title} slug={slug} tracks={tracks} playlistUrl={playlistUrl} />
      </div>
      <TrackList
        tracks={tracks}
        emptyText="No records made the log this time."
        userVotes={votes}
        onVote={handleVote}
      />
    </section>
  );
}
