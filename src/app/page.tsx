import Link from "next/link";
import { prisma } from "@/lib/db";
import Vinyl from "@/components/Vinyl";
import QuickStartButton from "@/components/QuickStartButton";
import HostedSessions from "@/components/HostedSessions";
import SavedNights from "@/components/SavedNights";

export const dynamic = "force-dynamic";

function fmtDate(d: Date) {
  return d.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}
function fmtTime(d: Date) {
  return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

export default async function Home() {
  const [activeEvents, pastEvents] = await Promise.all([
    prisma.event.findMany({
      where: { status: { in: ["upcoming", "live"] }, unlisted: false },
      orderBy: [{ status: "asc" }, { startsAt: "desc" }],
      take: 12,
    }),
    prisma.event.findMany({
      where: { status: "ended", unlisted: false },
      orderBy: { startsAt: "desc" },
      take: 8,
    }),
  ]);

  return (
    <main className="mx-auto max-w-3xl px-6 py-14 sm:py-16">
      <header className="flex flex-col items-start gap-6 sm:flex-row sm:items-center sm:gap-8">
        <Vinyl size={116} label="1337" sublabel="RPM" />
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.3em] text-amber">
            Listening nights, logged live
          </p>
          <h1 className="mt-2 text-5xl font-semibold tracking-tight">Vinyl Night</h1>
          <p className="mt-3 max-w-md text-muted">
            A passive one-way mirror for listening nights. Drop the needle in one tap — guests
            watch what&apos;s spinning live, rank tracks, and leave with the plain setlist.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <QuickStartButton />
            <Link
              href="/host"
              className="rounded-lg border border-line bg-surface2 px-4 py-2 text-sm font-medium text-ink transition hover:border-amber"
            >
              Plan an event
            </Link>
          </div>
        </div>
      </header>

      <HostedSessions />
      <SavedNights />

      <section className="mt-14">
        <p className="mb-4 font-mono text-xs uppercase tracking-[0.25em] text-muted">
          Live &amp; upcoming sessions
        </p>
        {activeEvents.length === 0 ? (
          <p className="rounded-2xl border border-line bg-surface p-6 text-sm text-muted">
            Nothing spinning yet. Hit Drop the needle for an instant listening session.
          </p>
        ) : (
          <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
            {activeEvents.map((e) => (
              <li key={e.id}>
                <Link
                  href={`/e/${e.slug}`}
                  className="flex items-baseline gap-4 px-5 py-4 hover:bg-surface2"
                >
                  <span className="w-24 shrink-0 font-mono text-xs text-muted">
                    {fmtDate(e.startsAt)}
                    <br />
                    {fmtTime(e.startsAt)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="font-medium">{e.title}</span>
                    {e.venue && <span className="text-muted"> · {e.venue}</span>}
                    {e.locked && (
                      <span className="ml-2 font-mono text-[10px] uppercase tracking-wider text-muted">
                        🔒 Locked
                      </span>
                    )}
                  </span>
                  {e.status === "live" && (
                    <span className="flex shrink-0 items-center gap-2 font-mono text-xs uppercase tracking-widest text-labelred">
                      <span className="live-dot h-2 w-2 rounded-full bg-labelred" />
                      Live
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {pastEvents.length > 0 && (
        <section className="mt-12">
          <p className="mb-4 font-mono text-xs uppercase tracking-[0.25em] text-muted">
            Saved archives
          </p>
          <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
            {pastEvents.map((e) => (
              <li key={e.id}>
                <Link
                  href={`/e/${e.slug}`}
                  className="flex items-baseline gap-4 px-5 py-3.5 hover:bg-surface2"
                >
                  <span className="w-24 shrink-0 font-mono text-xs text-muted">
                    {fmtDate(e.startsAt)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="font-medium">{e.title}</span>
                    {e.venue && <span className="text-muted"> · {e.venue}</span>}
                  </span>
                  <span className="font-mono text-xs text-muted">Setlist →</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
