import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { bus, channel } from "@/lib/bus";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const track = await prisma.track.findUnique({ where: { id } });
  if (!track) return NextResponse.json({ error: "Track not found" }, { status: 404 });

  let body: { rating?: unknown; vote?: unknown; prev?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  let nextUp = track.upvotes;
  let nextDown = track.downvotes;
  let nextRating = track.rating;

  if ("vote" in body) {
    const prev = body.prev === "up" || body.prev === "down" ? body.prev : null;
    const vote = body.vote === "up" || body.vote === "down" ? body.vote : null;
    if (prev === "up") nextUp = Math.max(0, nextUp - 1);
    if (prev === "down") nextDown = Math.max(0, nextDown - 1);
    if (vote === "up") nextUp += 1;
    if (vote === "down") nextDown += 1;
    nextRating = nextUp > nextDown ? 1 : nextDown > nextUp ? -1 : 0;
  } else {
    const rating = body.rating;
    if (rating !== -1 && rating !== 0 && rating !== 1) {
      return NextResponse.json({ error: "rating must be -1, 0, or 1" }, { status: 400 });
    }
    if (track.rating === 1 && rating !== 1) nextUp = Math.max(0, nextUp - 1);
    if (track.rating === -1 && rating !== -1) nextDown = Math.max(0, nextDown - 1);
    if (rating === 1 && track.rating !== 1) nextUp += 1;
    if (rating === -1 && track.rating !== -1) nextDown += 1;
    nextRating = rating;
  }

  const updated = await prisma.track.update({
    where: { id },
    data: { upvotes: nextUp, downvotes: nextDown, rating: nextRating },
  });

  bus.emit(channel(track.eventId), { type: "track_update", track: updated });
  return NextResponse.json({ track: updated });
}
