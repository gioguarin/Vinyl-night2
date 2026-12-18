#!/usr/bin/env python3
"""Free-tier live audio recognition via ShazamIO (zero API keys)."""
import asyncio
import json
import os
import subprocess
import sys
import tempfile


def transcode_to_wav(src_path: str) -> str:
    fd, wav_path = tempfile.mkstemp(prefix="vn_shazam_", suffix=".wav")
    os.close(fd)
    proc = subprocess.run(
        [
            "ffmpeg",
            "-hide_banner",
            "-loglevel",
            "error",
            "-y",
            "-i",
            src_path,
            "-ac",
            "1",
            "-ar",
            "44100",
            "-t",
            "15",
            wav_path,
        ],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )
    if proc.returncode != 0:
        try:
            os.unlink(wav_path)
        except OSError:
            pass
        raise RuntimeError(proc.stderr.decode("utf-8", errors="ignore").strip() or "ffmpeg failed")
    return wav_path


async def recognize_file(src_path: str) -> dict:
    from shazamio import Shazam

    wav_path = None
    try:
        wav_path = transcode_to_wav(src_path)
        shazam = Shazam()
        result = await shazam.recognize(wav_path)
        return result if isinstance(result, dict) else {}
    finally:
        if wav_path and os.path.exists(wav_path):
            try:
                os.unlink(wav_path)
            except OSError:
                pass


def main() -> int:
    if len(sys.argv) < 2:
        print(json.dumps({"error": "missing audio file path"}))
        return 1
    src_path = sys.argv[1]
    try:
        out = asyncio.run(recognize_file(src_path))
        print(json.dumps(out))
        return 0
    except Exception as exc:
        print(json.dumps({"error": str(exc)}))
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
