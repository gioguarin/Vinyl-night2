import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import LiveFeed from "@/components/LiveFeed";
import FollowNightCard from "@/components/FollowNightCard";
import HostQuickBar from "@/components/HostQuickBar";
import RecapTrackSection from "@/components/RecapTrackSection";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const event = await prisma.event.findUnique({ where: { slug } });
  return { title: event ? `${event.title} · Vinyl Night` : "Vinyl Night" };
}

function fmtWhen(d: Date) {
  return d.toLocaleString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default async function EventPage({ params }: Props) {
  const { slug } = await params;
  const event = await prisma.event.findUnique({
    where: { slug },
    include: { artists: { orderBy: { order: "asc" } } },
  });
  if (!event) notFound();

  const recapTracks =
    event.status === "ended"
      ? await prisma.track.findMany({
          where: { eventId: event.id, hidden: false },
          orderBy: { recognizedAt: "asc" },
        })
      : [];

  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <Link href="/" className="font-mono text-xs text-muted hover:text-amber">
        ← Vinyl Night
      </Link>

      <HostQuickBar slug={event.slug} />

      <header className="mt-6">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-mono text-xs uppercase tracking-[0.25em] text-amber">
            {fmtWhen(event.startsAt)}
          </p>
          {event.locked && (
            <span className="rounded-full border border-line bg-surface2 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-muted">
              🔒 Locked setlist
            </span>
          )}
        </div>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight">{event.title}</h1>
        {event.venue && <p className="mt-2 text-muted">{event.venue}</p>}
        {event.description && (
          <p className="mt-4 max-w-xl whitespace-pre-line text-ink/90">{event.description}</p>
        )}
      </header>

      {event.status === "live" && (
        <section className="mt-10 space-y-3">
          <LiveFeed
            eventId={event.id}
            eventTitle={event.title}
            eventSlug={event.slug}
            playlistUrl={event.playlistUrl}
          />
          <p className="text-right">
            <Link
              href={`/e/${event.slug}/live`}
              className="font-mono text-xs text-muted hover:text-amber"
            >
              Projector view →
            </Link>
          </p>
        </section>
      )}

      {event.status === "ended" && (
        <RecapTrackSection
          title={event.title}
          slug={event.slug}
          playlistUrl={event.playlistUrl}
          initialTracks={recapTracks}
        />
      )}

      <section className="mt-10">
        <FollowNightCard slug={event.slug} title={event.title} venue={event.venue} />
      </section>

      {event.artists.length > 0 && (
        <section className="mt-10">
          <p className="mb-3 font-mono text-xs uppercase tracking-[0.25em] text-muted">
            On the decks
          </p>
          <ul className="grid gap-3 sm:grid-cols-2">
            {event.artists.map((a) => {
              let url: string | null = null;
              try {
                url = a.links ? (JSON.parse(a.links).url ?? null) : null;
              } catch {
                url = null;
              }
              return (
                <li key={a.id} className="rounded-2xl border border-line bg-surface p-4">
                  <p className="font-medium">{a.name}</p>
                  {a.bio && <p className="mt-1 text-sm text-muted">{a.bio}</p>}
                  {url && (
                    <a
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 inline-block font-mono text-xs text-amber"
                    >
                      {url.replace(/^https?:\/\//, "")} ↗
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </main>
  );
}
