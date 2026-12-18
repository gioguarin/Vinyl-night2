import { describe, it, expect } from "vitest";
import { parseShazamResponse } from "@/lib/recognition/shazam";

describe("parseShazamResponse", () => {
  it("extracts title, artist, album, cover art, isrc, and confidence", () => {
    const match = parseShazamResponse({
      matches: [{ frequencyskew: 0.0002, timeskew: 0.001 }],
      track: {
        title: "Accordion",
        subtitle: "Madvillain",
        isrc: "US2S70407303",
        images: {
          coverarthq: "https://example.com/madvillainy-hq.jpg",
          coverart: "https://example.com/madvillainy.jpg",
        },
        sections: [
          {
            type: "SONG",
            metadata: [{ title: "Album", text: "Madvillainy" }],
          },
        ],
      },
    });
    expect(match).not.toBeNull();
    expect(match?.title).toBe("Accordion");
    expect(match?.artist).toBe("Madvillain");
    expect(match?.album).toBe("Madvillainy");
    expect(match?.artworkUrl).toBe("https://example.com/madvillainy-hq.jpg");
    expect(match?.isrc).toBe("US2S70407303");
    expect(match?.provider).toBe("shazam");
    expect(match?.confidence).toBeGreaterThanOrEqual(0.9);
  });

  it("returns null when no track matched", () => {
    expect(parseShazamResponse({ matches: [] })).toBeNull();
  });

  it("throws on helper error", () => {
    expect(() => parseShazamResponse({ error: "ffmpeg failed" })).toThrow(/ffmpeg failed/);
  });
});
