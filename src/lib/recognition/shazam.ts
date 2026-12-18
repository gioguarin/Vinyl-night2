import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import type { Match, RecognitionProvider } from "./types";

const execFileAsync = promisify(execFile);

interface ShazamMatchItem {
  frequencyskew?: number;
  timeskew?: number;
}
interface ShazamSectionMeta {
  title?: string;
  text?: string;
}
interface ShazamSection {
  type?: string;
  metadata?: ShazamSectionMeta[];
}
interface ShazamTrack {
  title?: string;
  subtitle?: string;
  isrc?: string;
  images?: {
    coverarthq?: string;
    coverart?: string;
    background?: string;
  };
  sections?: ShazamSection[];
}
interface ShazamResponse {
  error?: string;
  matches?: ShazamMatchItem[];
  track?: ShazamTrack;
}

function estimateConfidence(matches?: ShazamMatchItem[]): number {
  if (!matches || matches.length === 0) return 0.9;
  const first = matches[0];
  const fSkew = Math.abs(first.frequencyskew ?? 0);
  const tSkew = Math.abs(first.timeskew ?? 0);
  const bonus = Math.min(0.03, (matches.length - 1) * 0.01);
  const score = 0.95 - fSkew * 25 - tSkew * 1.5 + bonus;
  return Math.round(Math.max(0.75, Math.min(0.99, score)) * 100) / 100;
}

/** Exported for unit tests. Throws on helper error; returns null on no match. */
export function parseShazamResponse(json: unknown): Match | null {
  const res = json as ShazamResponse;
  if (res?.error) {
    throw new Error(`Shazam recognizer error: ${res.error}`);
  }
  const t = res?.track;
  if (!t || !t.title || !t.subtitle) return null;

  let album: string | null = null;
  for (const section of t.sections ?? []) {
    for (const m of section.metadata ?? []) {
      if (m.title?.toLowerCase() === "album" && m.text) {
        album = m.text;
        break;
      }
    }
    if (album) break;
  }

  const artworkUrl = t.images?.coverarthq ?? t.images?.coverart ?? null;

  return {
    title: t.title,
    artist: t.subtitle,
    album,
    artworkUrl,
    isrc: t.isrc ?? null,
    spotifyId: null,
    confidence: estimateConfidence(res.matches),
    provider: "shazam",
  };
}

function extFromMime(mime: string): string {
  const m = mime.toLowerCase();
  if (m.includes("mp4") || m.includes("m4a")) return ".mp4";
  if (m.includes("ogg")) return ".ogg";
  if (m.includes("wav")) return ".wav";
  if (m.includes("mpeg") || m.includes("mp3")) return ".mp3";
  return ".webm";
}

function resolvePython(): string {
  if (process.env.SHAZAM_PYTHON) return process.env.SHAZAM_PYTHON;
  if (existsSync("/opt/shazam-venv/bin/python3")) return "/opt/shazam-venv/bin/python3";
  return "python3";
}

export const shazamProvider: RecognitionProvider = {
  name: "shazam",
  async recognize(audio: Buffer, mime: string): Promise<Match | null> {
    const dir = await mkdtemp(join(tmpdir(), "vn-clip-"));
    const clipPath = join(dir, `clip${extFromMime(mime || "audio/webm")}`);
    const scriptPath = join(process.cwd(), "scripts", "recognize_shazam.py");

    try {
      await writeFile(clipPath, audio);
      const { stdout } = await execFileAsync(resolvePython(), [scriptPath, clipPath], {
        timeout: 25_000,
        maxBuffer: 4 * 1024 * 1024,
      });
      const parsed = JSON.parse(stdout.trim() || "{}");
      return parseShazamResponse(parsed);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  },
};
