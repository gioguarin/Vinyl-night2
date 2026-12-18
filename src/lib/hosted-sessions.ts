export interface HostedSessionEntry {
  slug: string;
  title: string;
  hostKey: string;
  updatedAt: string;
}

const HOSTED_KEY = "vn_hosted_sessions";
const VOTES_KEY = "vn_track_votes";

export type UserVote = "up" | "down";

export function readHostedSessions(): HostedSessionEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(HOSTED_KEY);
    return raw ? (JSON.parse(raw) as HostedSessionEntry[]) : [];
  } catch {
    return [];
  }
}

export function rememberHostedSession(entry: { slug: string; title: string; hostKey: string }) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(`vn_key_${entry.slug}`, entry.hostKey);
    const list = readHostedSessions().filter((x) => x.slug !== entry.slug);
    const next: HostedSessionEntry[] = [
      { ...entry, updatedAt: new Date().toISOString() },
      ...list,
    ].slice(0, 12);
    localStorage.setItem(HOSTED_KEY, JSON.stringify(next));
  } catch {
    /* ignore storage quota errors */
  }
}

export function readTrackVotes(): Record<string, UserVote> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(VOTES_KEY);
    return raw ? (JSON.parse(raw) as Record<string, UserVote>) : {};
  } catch {
    return {};
  }
}

export function writeTrackVote(trackId: string, vote: UserVote | null) {
  if (typeof window === "undefined") return;
  try {
    const map = readTrackVotes();
    if (vote) {
      map[trackId] = vote;
    } else {
      delete map[trackId];
    }
    localStorage.setItem(VOTES_KEY, JSON.stringify(map));
  } catch {
    /* ignore */
  }
}
