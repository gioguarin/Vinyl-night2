/** The spinning record — Vinyl Night's signature element with the 1337 center label. */
export default function Vinyl({
  size = 160,
  spinning = true,
  label = "1337",
  sublabel,
}: {
  size?: number;
  spinning?: boolean;
  label?: string | null;
  sublabel?: string | null;
}) {
  const labelSize = Math.round(size * 0.38);
  const holeSize = Math.max(6, Math.round(size * 0.055));
  const topText = label || "1337";

  return (
    <div
      className={`vinyl relative shrink-0 ${spinning ? "vinyl-spin" : ""}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <div
        className="absolute rounded-full bg-labelred flex flex-col items-center justify-between overflow-hidden border border-black/20"
        style={{
          width: labelSize,
          height: labelSize,
          left: "50%",
          top: "50%",
          transform: "translate(-50%, -50%)",
          paddingTop: Math.max(3, Math.round(labelSize * 0.13)),
          paddingBottom: Math.max(3, Math.round(labelSize * 0.13)),
        }}
      >
        <span
          className="font-mono font-bold uppercase tracking-[0.14em] text-center leading-none text-[color:var(--bg)]"
          style={{ fontSize: Math.max(8, Math.round(size * 0.068)) }}
        >
          {topText.slice(0, 12)}
        </span>

        <div
          className="rounded-full bg-bg shrink-0"
          style={{
            width: holeSize,
            height: holeSize,
          }}
        />

        <span
          className="font-mono uppercase tracking-[0.1em] text-center leading-none text-[color:var(--bg)]/80 truncate max-w-[82%]"
          style={{ fontSize: Math.max(6, Math.round(size * 0.036)) }}
        >
          {(sublabel ?? "RPM").slice(0, 12)}
        </span>
      </div>
    </div>
  );
}
