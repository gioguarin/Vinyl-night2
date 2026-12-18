"use client";

import Link from "next/link";
import { use, useCallback, useEffect, useRef, useState } from "react";
import NowPlayingCard, { type TrackView } from "@/components/NowPlayingCard";
import TrackList from "@/components/TrackList";
import CopyButton from "@/components/CopyButton";
import HourglassCountdown from "@/components/HourglassCountdown";
import {
  readTrackVotes,
  rememberHostedSession,
  writeTrackVote,
  type UserVote,
} from "@/lib/hosted-sessions";

const SAMPLE_MS = 10_000; // 10s sample window — optimal for ShazamIO & AudD
const INTERVAL_MS = 60_000; // auto-sample once per minute
const FAIL_LIMIT = 3; // consecutive failures before backing off one cycle

interface LogEntry {
  at: string;
  text: string;
  kind: "match" | "miss" | "skip" | "error" | "info";
}
interface EventInfo {
  id: string;
  slug: string;
  title: string;
  status: string;
  locked?: boolean;
}

function pickMime(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  return ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"].find((m) =>
    MediaRecorder.isTypeSupported(m)
  );
}

function buildM3u(title: string, tracks: TrackView[]): string {
  const lines = ["#EXTM3U", `#PLAYLIST:${title}`];
  for (const t of tracks) {
    if ((t.rating ?? 0) === -1) continue;
    lines.push(`#EXTINF:-1,${t.artist} - ${t.title}`);
    lines.push(`${t.artist} - ${t.title}`);
  }
  return lines.join("\n") + "\n";
}

export default function ListenerPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const [key, setKey] = useState<string | null>(null);
  const [event, setEvent] = useState<EventInfo | null>(null);
  const [provider, setProvider] = useState<string | null>(null);
  const [tracks, setTracks] = useState<TrackView[]>([]); // newest first
  const [votes, setVotes] = useState<Record<string, UserVote>>({});
  const [running, setRunning] = useState(false);
  const [recording, setRecording] = useState(false);
  const [samples, setSamples] = useState(0);
  const [log, setLog] = useState<LogEntry[]>([]);
  const [fatal, setFatal] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [flipKey, setFlipKey] = useState(0);
  const [manualCooldownUntil, setManualCooldownUntil] = useState(0);
  const [timerWindow, setTimerWindow] = useState<{ start: number; end: number }>({
    start: 0,
    end: 0,
  });

  const streamRef = useRef<MediaStream | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number>(0);
  const meterRef = useRef<HTMLDivElement | null>(null);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  const failStreak = useRef(0);
  const skipNext = useRef(false);
  const runningRef = useRef(false);
  const nextCycleAtRef = useRef<number>(0);

  const addLog = useCallback((text: string, kind: LogEntry["kind"]) => {
    const at = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    setLog((prev) => [{ at, text, kind }, ...prev].slice(0, 60));
  }, []);

  // Host key: URL first, then localStorage (shared with the console).
  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get("key");
    const stored = localStorage.getItem(`vn_key_${slug}`);
    if (fromUrl) localStorage.setItem(`vn_key_${slug}`, fromUrl);
    setKey(fromUrl ?? stored);
    setVotes(readTrackVotes());
  }, [slug]);

  useEffect(() => {
    fetch(`/api/events/${slug}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!json) return;
        setEvent(json.event);
        if (json.recognitionProvider) setProvider(json.recognitionProvider);
        const k = new URLSearchParams(window.location.search).get("key") ?? localStorage.getItem(`vn_key_${slug}`);
        if (k && json.event?.title) {
          rememberHostedSession({ slug, title: json.event.title, hostKey: k });
        }
      })
      .catch(() => setFatal("Could not load the session."));
  }, [slug]);

  // Load existing tracks for this session so refresh preserves the set log.
  useEffect(() => {
    if (!event) return;
    fetch(`/api/events/${event.id}/tracks`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!json?.tracks) return;
        const sorted = [...(json.tracks as TrackView[])].sort(
          (a, b) => new Date(b.recognizedAt).getTime() - new Date(a.recognizedAt).getTime()
        );
        setTracks(sorted);
      })
      .catch(() => {});
  }, [event]);

  const acquireWakeLock = async () => {
    try {
      if ("wakeLock" in navigator) {
        wakeLockRef.current = await navigator.wakeLock.request("screen");
      }
    } catch {
      addLog("Screen wake lock unavailable — keep the screen on manually.", "info");
    }
  };

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible" && runningRef.current) acquireWakeLock();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const meterLoop = () => {
    const analyser = analyserRef.current;
    const el = meterRef.current;
    if (analyser && el) {
      const data = new Uint8Array(analyser.fftSize);
      analyser.getByteTimeDomainData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i++) {
        const v = (data[i] - 128) / 128;
        sum += v * v;
      }
      const rms = Math.sqrt(sum / data.length);
      el.style.width = `${Math.min(100, Math.round(rms * 300))}%`;
    }
    rafRef.current = requestAnimationFrame(meterLoop);
  };

  const upload = async (blob: Blob) => {
    if (!event || !key) return;
    const form = new FormData();
    const ext = blob.type.includes("mp4") ? "sample.mp4" : "sample.webm";
    form.append("audio", blob, ext);
    form.append("hostKey", key);
    try {
      const res = await fetch(`/api/events/${event.id}/recognize`, {
        method: "POST",
        body: form,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
      failStreak.current = 0;
      if (!json.matched) {
        addLog("No match — between records, or room chatter.", "miss");
      } else if (json.skipped) {
        if (json.reason === "duplicate") {
          addLog(`Still spinning: ${json.match.title}`, "skip");
        } else {
          addLog(`Low confidence — skipped ${json.match.title}`, "skip");
        }
      } else if (json.track) {
        const t = json.track as TrackView;
        setTracks((prev) => [t, ...prev.filter((x) => x.id !== t.id)]);
        const pct =
          t.confidence != null ? ` (${Math.round(t.confidence * 100)}%)` : "";
        addLog(`${t.title} — ${t.artist}${pct}`, "match");
      }
    } catch (err) {
      failStreak.current += 1;
      addLog(`Recognition error: ${String(err instanceof Error ? err.message : err)}`, "error");
      if (failStreak.current >= FAIL_LIMIT) {
        skipNext.current = true;
        failStreak.current = 0;
        addLog("Backing off — skipping next auto cycle.", "info");
      }
    }
  };

  const captureOnce = () => {
    if (!streamRef.current) return;
    if (recorderRef.current?.state === "recording") return;

    const mime = pickMime();
    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(streamRef.current, mime ? { mimeType: mime } : undefined);
    } catch {
      addLog("This browser can't record audio clips.", "error");
      return;
    }
    recorderRef.current = recorder;
    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (e: BlobEvent) => {
      if (e.data.size > 0) chunks.push(e.data);
    };
    recorder.onstop = () => {
      const stoppedAt = Date.now();
      setRecording(false);
      setTimerWindow({ start: stoppedAt, end: Math.max(stoppedAt, nextCycleAtRef.current) });
      setFlipKey((k) => k + 1);
      recorderRef.current = null;
      setSamples((s) => s + 1);
      const blob = new Blob(chunks, { type: mime ?? "audio/webm" });
      if (blob.size > 0) upload(blob);
    };
    const startedAt = Date.now();
    setTimerWindow({ start: startedAt, end: startedAt + SAMPLE_MS });
    recorder.start();
    setRecording(true);
    setFlipKey((k) => k + 1);
    setTimeout(() => {
      if (recorder.state === "recording") recorder.stop();
    }, SAMPLE_MS);
  };

  const runCycle = () => {
    if (!runningRef.current || !streamRef.current) return;
    const now = Date.now();
    nextCycleAtRef.current = now + INTERVAL_MS;
    if (skipNext.current) {
      skipNext.current = false;
      setTimerWindow({ start: now, end: nextCycleAtRef.current });
      setFlipKey((k) => k + 1);
      addLog("Skipped this cycle (backoff).", "info");
      return;
    }
    captureOnce();
  };

  const ensureMic = async (): Promise<boolean> => {
    if (streamRef.current) return true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      streamRef.current = stream;
      const Ctx = window.AudioContext;
      const ctx = new Ctx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      source.connect(analyser);
      audioCtxRef.current = ctx;
      analyserRef.current = analyser;
      return true;
    } catch {
      setFatal("Microphone access denied. Allow the mic and try again.");
      return false;
    }
  };

  const start = async () => {
    setFatal(null);
    if (!key) {
      setFatal("Missing host key — open this page from the host console or Quick Session.");
      return;
    }
    const ok = await ensureMic();
    if (!ok) return;
    runningRef.current = true;
    setRunning(true);
    await acquireWakeLock();
    addLog("Auto-listening — 10s clip every minute.", "info");
    meterLoop();
    runCycle();
    intervalRef.current = setInterval(runCycle, INTERVAL_MS);
  };

  const identifyNow = async () => {
    setFatal(null);
    if (!key) {
      setFatal("Missing host key.");
      return;
    }
    if (Date.now() < manualCooldownUntil) return;
    setManualCooldownUntil(Date.now() + 15_000);
    if (!runningRef.current) {
      await start();
      return;
    }
    addLog("Manual sample triggered…", "info");
    captureOnce();
  };

  const stop = () => {
    runningRef.current = false;
    setRunning(false);
    setRecording(false);
    setManualCooldownUntil(0);
    if (intervalRef.current) clearInterval(intervalRef.current);
    intervalRef.current = null;
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    audioCtxRef.current?.close();
    audioCtxRef.current = null;
    analyserRef.current = null;
    wakeLockRef.current?.release().catch(() => {});
    wakeLockRef.current = null;
    addLog("Stopped.", "info");
  };

  useEffect(() => () => stop(), []); // eslint-disable-line react-hooks/exhaustive-deps

  // Smooth 10fps sand timer tick while auto-listening is active.
  useEffect(() => {
    if (!running) return;
    setNowMs(Date.now());
    const t = setInterval(() => setNowMs(Date.now()), 100);
    return () => clearInterval(t);
  }, [running]);

  const hourglassState: "idle" | "waiting" | "recording" = !running
    ? "idle"
    : recording
      ? "recording"
      : "waiting";

  let hourglassProgress = 0;
  let hourglassSeconds = 0;
  if (hourglassState !== "idle" && timerWindow.end > timerWindow.start) {
    const total = Math.max(1, timerWindow.end - timerWindow.start);
    const remaining = Math.max(0, timerWindow.end - nowMs);
    hourglassProgress = 1 - remaining / total;
    hourglassSeconds = Math.ceil(remaining / 1000);
  }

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

  const downloadM3u = () => {
    if (!event || tracks.length === 0) return;
    const content = buildM3u(event.title, [...tracks].reverse());
    const blob = new Blob([content], { type: "audio/x-mpegurl" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${event.slug}.m3u`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const cooldownSecs = Math.max(0, Math.ceil((manualCooldownUntil - nowMs) / 1000));

  const [nowPlaying, ...history] = tracks;
  const setlistText = [...tracks]
    .reverse()
    .filter((t) => (t.rating ?? 0) !== -1)
    .map((t) => `• ${t.title} — ${t.artist}`)
    .join("\n");

  const kindColor: Record<LogEntry["kind"], string> = {
    match: "text-amber",
    miss: "text-muted",
    skip: "text-muted",
    error: "text-labelred",
    info: "text-ink",
  };

  return (
    <main className="mx-auto max-w-2xl px-6 py-10">
      <div className="flex items-center justify-between gap-4">
        <Link href="/" className="font-mono text-xs text-muted hover:text-amber">
          ← Vinyl Night
        </Link>
        <div className="flex items-center gap-3">
          <Link href={`/e/${slug}`} className="font-mono text-xs text-muted hover:text-amber">
            Share view ↗
          </Link>
          <Link
            href={`/host/e/${slug}`}
            className="font-mono text-xs text-muted hover:text-amber"
          >
            Host console
          </Link>
        </div>
      </div>

      <header className="mt-4 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.25em] text-amber">
            Live listener{provider ? ` · ${provider}` : ""}
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">
            {event?.title ?? "Loading…"}
          </h1>
        </div>
        <span className="font-mono text-xs text-muted">
          {tracks.length} {tracks.length === 1 ? "spin" : "spins"} · {samples} samples
        </span>
      </header>

      {event?.locked && (
        <p className="mt-4 rounded-xl border border-line bg-surface2 px-4 py-2.5 font-mono text-xs text-amber">
          🔒 This session is locked — unlock it in the Host console to record new spins.
        </p>
      )}

      <section className="mt-6">
        <NowPlayingCard
          track={nowPlaying ?? null}
          userVote={nowPlaying ? (votes[nowPlaying.id] ?? null) : null}
          onVote={handleVote}
        />
      </section>

      <section className="mt-5 flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5">
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <button
            onClick={running ? stop : start}
            disabled={!event || key === null || Boolean(event.locked)}
            className={`flex-1 rounded-xl px-5 py-3.5 text-base font-semibold transition disabled:opacity-50 ${
              running
                ? "border border-line bg-surface2 text-ink hover:border-labelred"
                : "bg-amber text-[color:var(--bg)] hover:brightness-105"
            }`}
          >
            {running ? "Stop listening" : "Start listening"}
          </button>
          <button
            type="button"
            onClick={identifyNow}
            disabled={!event || key === null || recording || Boolean(event.locked) || cooldownSecs > 0}
            className="rounded-xl border border-amber/40 bg-amber/10 px-5 py-3.5 text-sm font-medium text-amber transition hover:bg-amber/20 disabled:opacity-50"
          >
            {recording
              ? "● Sampling 10s…"
              : cooldownSecs > 0
                ? `Cooldown (${cooldownSecs}s)`
                : "Identify now"}
          </button>
        </div>

        <div className="w-full">
          <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-widest text-muted">
            <span>Room mic</span>
            <HourglassCountdown
              progress={hourglassProgress}
              secondsLeft={hourglassSeconds}
              state={hourglassState}
              flipKey={flipKey}
            />
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-surface2">
            <div ref={meterRef} className="h-full bg-amber transition-[width]" style={{ width: 0 }} />
          </div>
          <p className="mt-2 font-mono text-[10px] leading-relaxed text-muted">
            Free ShazamIO recognizer · auto-samples 10s every 60s (~60/hr) with a 15s manual
            cooldown to avoid rate limits. No session time limit — keep this tab open &amp; awake on
            mobile. Your Quick Session is private to this browser unless you share the link.
          </p>
        </div>
      </section>

      {fatal && <p className="mt-4 text-sm text-labelred">{fatal}</p>}
      {key === null && (
        <p className="mt-4 text-sm text-labelred">
          Missing host key — start a Quick Session from the home page or open from your host console.
        </p>
      )}

      {tracks.length > 0 && (
        <section className="mt-8">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="font-mono text-xs uppercase tracking-[0.25em] text-muted">
              Tonight&apos;s log · {tracks.length}
            </p>
            <div className="flex items-center gap-2">
              <CopyButton text={setlistText} label="Copy bullet list" />
              <button
                type="button"
                onClick={downloadM3u}
                className="rounded-lg border border-line bg-surface2 px-3 py-1.5 font-mono text-xs text-ink hover:border-amber"
              >
                Download .m3u
              </button>
            </div>
          </div>
          <TrackList
            tracks={history}
            emptyText="Your next identified track will appear below the current record."
            userVotes={votes}
            onVote={handleVote}
          />
        </section>
      )}

      <details className="mt-8 rounded-2xl border border-line bg-surface p-4">
        <summary className="cursor-pointer font-mono text-xs uppercase tracking-[0.25em] text-muted hover:text-ink">
          Session log ({log.length})
        </summary>
        <ul className="mt-3 max-h-56 space-y-1 overflow-y-auto font-mono text-xs">
          {log.length === 0 && <li className="text-muted">Waiting for first sample…</li>}
          {log.map((l, i) => (
            <li key={i} className={kindColor[l.kind]}>
              <span className="text-muted">{l.at}</span> {l.text}
            </li>
          ))}
        </ul>
      </details>
    </main>
  );
}
