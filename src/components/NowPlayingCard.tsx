"use client";

import Vinyl from "./Vinyl";
import type { UserVote } from "@/lib/hosted-sessions";

export interface TrackView {
  id: string;
  title: string;
  artist: string;
  album?: string | null;
  artworkUrl?: string | null;
  confidence?: number | null;
  rating?: number;
  upvotes?: number;
  downvotes?: number;
  provider?: string;
  recognizedAt: string | Date;
}

function timeOf(t: string | Date) {
  return new Date(t).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function fmtConfidence(confidence?: number | null): string | null {
  if (confidence == null || !Number.isFinite(confidence)) return null;
  const pct = confidence <= 1 ? Math.round(confidence * 100) : Math.round(confidence);
  return `${Math.max(0, Math.min(100, pct))}%`;
}

export default function NowPlayingCard({
  track,
  size = "page",
  userVote = null,
  onVote,
}: {
  track: TrackView | null;
  size?: "page" | "projector";
  userVote?: UserVote | null;
  onVote?: (trackId: string, nextVote: UserVote | null) => void;
}) {
  const big = size === "projector";
  const art = big ? 264 : 156;
  const discSize = Math.round(art * 0.94);
  const peekOffset = Math.round(art * 0.44);
  const stageWidth = track ? art + peekOffset : art;
  const confText = fmtConfidence(track?.confidence);
  const upvotes = track?.upvotes ?? 0;
  const downvotes = track?.downvotes ?? 0;

  return (
    <div
      className={`flex flex-col items-center gap-6 rounded-2xl border border-line bg-surface p-6 text-center sm:flex-row sm:text-left ${
        big ? "md:gap-12 md:p-12" : ""
      }`}
    >
      {track ? (
        <div
          key={track.id}
          className="relative shrink-0 select-none"
          style={{ width: stageWidth, height: art }}
        >
          {/* Peeking 1337 spinning vinyl emerging from the right edge of the sleeve */}
          <div
            className="vinyl-peek-disc absolute top-1/2"
            style={{
              left: peekOffset,
              width: discSize,
              height: discSize,
              marginTop: -Math.round(discSize / 2),
            }}
          >
            <Vinyl size={discSize} spinning={true} label="1337" sublabel={track.artist} />
          </div>

          {/* Front Album Jacket Sleeve (real artwork or tactile vintage pressing jacket) */}
          <div
            className="vinyl-sleeve relative z-10 overflow-hidden rounded-lg"
            style={{ width: art, height: art }}
          >
            {track.artworkUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={track.artworkUrl}
                alt={`${track.title} by ${track.artist} album cover`}
                width={art}
                height={art}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full flex-col justify-between bg-gradient-to-br from-[#2a1f18] via-[#1c1410] to-[#120d0a] p-4 text-left">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[9px] uppercase tracking-[0.22em] text-amber/90">
                    1337 RPM
                  </span>
                  <span className="h-1.5 w-1.5 rounded-full bg-labelred" />
                </div>
                <div className="my-auto py-1">
                  <p
                    className={`line-clamp-2 font-semibold leading-tight tracking-tight text-ink ${
                      big ? "text-2xl" : "text-sm"
                    }`}
                  >
                    {track.album || track.title}
                  </p>
                  <p
                    className={`mt-1 truncate font-mono uppercase tracking-[0.14em] text-amber/80 ${
                      big ? "text-xs" : "text-[10px]"
                    }`}
                  >
                    {track.artist}
                  </p>
                </div>
                <div className="flex items-center justify-between border-t border-amber/20 pt-2 font-mono text-[9px] uppercase tracking-[0.2em] text-muted">
                  <span>STEREO</span>
                  <span>SIDE A</span>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="relative shrink-0">
          <Vinyl size={art} spinning={false} label="1337" sublabel="waiting" />
        </div>
      )}

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
          <p className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.25em] text-amber">
            {track && <span className="live-dot h-2 w-2 rounded-full bg-amber" />}
            <span>{track ? "Now spinning" : "Listening"}</span>
          </p>
          {track && confText && (
            <span className="rounded-full border border-amber/30 bg-amber/10 px-2.5 py-0.5 font-mono text-[11px] text-amber">
              {confText} match
            </span>
          )}
        </div>

        {track ? (
          <>
            <h2
              className={`mt-2 font-semibold tracking-tight ${
                big ? "text-4xl md:text-6xl" : "text-2xl md:text-3xl"
              }`}
            >
              {track.title}
            </h2>
            <p className={`mt-1 text-muted ${big ? "text-2xl md:text-3xl" : "text-lg"}`}>
              {track.artist}
            </p>
            <p className="mt-3 font-mono text-xs text-muted">
              dropped {timeOf(track.recognizedAt)}
              {track.album ? ` · ${track.album}` : ""}
            </p>

            {!big && onVote && (
              <div className="mt-4 flex items-center justify-center gap-2 sm:justify-start">
                <button
                  type="button"
                  onClick={() => onVote(track.id, userVote === "up" ? null : "up")}
                  aria-label="Thumbs up"
                  aria-pressed={userVote === "up"}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono text-xs transition ${
                    userVote === "up"
                      ? "border-amber bg-amber/20 text-amber"
                      : "border-line bg-surface2 text-muted hover:border-amber/60 hover:text-ink"
                  }`}
                >
                  <span aria-hidden="true">👍</span>
                  <span>{upvotes}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onVote(track.id, userVote === "down" ? null : "down")}
                  aria-label="Thumbs down"
                  aria-pressed={userVote === "down"}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono text-xs transition ${
                    userVote === "down"
                      ? "border-labelred bg-labelred/20 text-labelred"
                      : "border-line bg-surface2 text-muted hover:border-labelred/60 hover:text-ink"
                  }`}
                >
                  <span aria-hidden="true">👎</span>
                  <span>{downvotes}</span>
                </button>
              </div>
            )}
          </>
        ) : (
          <p className={`mt-2 text-muted ${big ? "text-2xl" : ""}`}>
            Waiting for the needle to drop…
          </p>
        )}
      </div>
    </div>
  );
}
