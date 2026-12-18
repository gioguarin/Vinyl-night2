"use client";

/**
 * Minimalist brass & amber sand hourglass for Vinyl Night's 60s auto-sampling cycle.
 * progress: 0 = full top bulb (cycle start), 1 = empty top / full bottom (next sample due).
 */
export default function HourglassCountdown({
  progress,
  secondsLeft,
  state,
  flipKey = 0,
}: {
  progress: number;
  secondsLeft: number;
  state: "idle" | "waiting" | "recording";
  flipKey?: number;
}) {
  const p = Math.max(0, Math.min(1, progress));
  // Top bulb clip height shrinks from 9.5 -> 0 as p goes 0 -> 1
  const topFill = state === "idle" ? 0.5 : state === "recording" ? 1 - p : 1 - p;
  const bottomFill = state === "idle" ? 0.5 : p;

  const topHeight = topFill * 9.5;
  const topY = 12 - topHeight;
  const bottomHeight = bottomFill * 9.5;
  const bottomY = 23.5 - bottomHeight;

  const isActive = state === "waiting" || state === "recording";
  const sandColor = state === "recording" ? "#e8a34c" : "#d49546";
  const frameColor = state === "recording" ? "#e8a34c" : "#9c8d7b";

  return (
    <span
      className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-widest"
      title={
        state === "recording"
          ? `Sampling audio (${secondsLeft}s left)`
          : state === "waiting"
            ? `Next auto-sample in ${secondsLeft}s`
            : "Listener paused"
      }
    >
      <svg
        key={flipKey}
        width="16"
        height="20"
        viewBox="0 0 20 26"
        fill="none"
        aria-hidden="true"
        className={`shrink-0 ${
          state === "idle" ? "opacity-45" : "hourglass-flip"
        }`}
      >
        <defs>
          {/* Top bulb inner chamber */}
          <clipPath id="hg-top-bulb">
            <path d="M4.2 3.2 H15.8 L10.7 11.7 H9.3 Z" />
          </clipPath>
          {/* Bottom bulb inner chamber */}
          <clipPath id="hg-bot-bulb">
            <path d="M9.3 14.3 H10.7 L15.8 22.8 H4.2 Z" />
          </clipPath>
        </defs>

        {/* Top & bottom caps */}
        <line x1="3" y1="2.2" x2="17" y2="2.2" stroke={frameColor} strokeWidth="1.5" strokeLinecap="round" />
        <line x1="3" y1="23.8" x2="17" y2="23.8" stroke={frameColor} strokeWidth="1.5" strokeLinecap="round" />

        {/* Glass outline */}
        <path
          d="M4.2 2.8 H15.8 L11 11.8 C10.6 12.6 10.6 13.4 11 14.2 L15.8 23.2 H4.2 L9 14.2 C9.4 13.4 9.4 12.6 9 11.8 Z"
          stroke={frameColor}
          strokeWidth="1.2"
          strokeLinejoin="round"
          fill="rgba(232, 163, 76, 0.04)"
        />

        {/* Top sand */}
        <rect
          x="3"
          y={topY}
          width="14"
          height={topHeight}
          fill={sandColor}
          clipPath="url(#hg-top-bulb)"
          opacity={state === "idle" ? 0.45 : 0.92}
        />

        {/* Bottom sand */}
        <rect
          x="3"
          y={bottomY}
          width="14"
          height={bottomHeight}
          fill={sandColor}
          clipPath="url(#hg-bot-bulb)"
          opacity={state === "idle" ? 0.45 : 0.92}
        />

        {/* Subtle falling sand trickle when actively counting down */}
        {isActive && p < 0.98 && (
          <line
            x1="10"
            y1="12.2"
            x2="10"
            y2={Math.max(13.5, bottomY + 0.5)}
            stroke={sandColor}
            strokeWidth="1.1"
            strokeDasharray="1.4 1.6"
            className="hourglass-trickle"
          />
        )}
      </svg>

      <span className={state === "recording" ? "text-amber" : "text-muted"}>
        {state === "recording"
          ? `listening · ${secondsLeft}s`
          : state === "waiting"
            ? `${secondsLeft}s`
            : "idle"}
      </span>
    </span>
  );
}
