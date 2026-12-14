import { describe, expect, it } from "vitest";
import { NIP35_KIND, parseNip35Torrent } from "./nip35";

const validEvent = {
  kind: NIP35_KIND,
  content: "A public-domain dataset\nVersion 1",
  tags: [
    ["title", "Example dataset"],
    ["x", "0123456789abcdef0123456789abcdef01234567"],
    ["file", "data/train.jsonl", "1024"],
    ["tracker", "udp://tracker.example.org:1337/announce"],
    ["tracker", "https://tracker.example.org/announce"],
    ["t", "dataset"],
    ["i", "huggingface:example/model"],
  ],
};

describe("NIP-35 kind 2003 adapter", () => {
  it("parses a valid torrent and constructs a complete magnet URI", () => {
    const torrent = parseNip35Torrent(validEvent);
    expect(torrent).toMatchObject({
      title: "Example dataset",
      infoHashV1: "0123456789abcdef0123456789abcdef01234567",
      description: "A public-domain dataset\nVersion 1",
      files: [{ path: "data/train.jsonl", size: 1024 }],
      trackers: ["udp://tracker.example.org:1337/announce", "https://tracker.example.org/announce"],
      categories: ["dataset"],
      externalIds: ["huggingface:example/model"],
    });
    expect(torrent?.magnetUri).toBe(
      "magnet:?xt=urn:btih:0123456789abcdef0123456789abcdef01234567&dn=Example%20dataset&tr=udp%3A%2F%2Ftracker.example.org%3A1337%2Fannounce&tr=https%3A%2F%2Ftracker.example.org%2Fannounce",
    );
  });

  it("rejects non-NIP-35 events and missing required tags", () => {
    expect(parseNip35Torrent({ ...validEvent, kind: 1 })).toBeNull();
    expect(parseNip35Torrent({ ...validEvent, tags: validEvent.tags.filter(([name]) => name !== "title") })).toBeNull();
    expect(parseNip35Torrent({ ...validEvent, tags: validEvent.tags.filter(([name]) => name !== "x") })).toBeNull();
  });

  it("rejects malformed, non-v1, or ambiguous info hashes", () => {
    for (const hash of ["", "abc", "g".repeat(40), "a".repeat(64)]) {
      const tags = validEvent.tags.map((tag) => tag[0] === "x" ? ["x", hash] : tag);
      expect(parseNip35Torrent({ ...validEvent, tags })).toBeNull();
    }
    expect(parseNip35Torrent({ ...validEvent, tags: [...validEvent.tags, ["x", "f".repeat(40)]] })).toBeNull();
  });

  it("ignores malformed optional files and unsafe tracker schemes without losing the torrent", () => {
    const torrent = parseNip35Torrent({
      ...validEvent,
      tags: [...validEvent.tags, ["file", "bad.bin", "1.5"], ["tracker", "javascript:alert(1)"]],
    });
    expect(torrent?.files).toEqual([{ path: "data/train.jsonl", size: 1024 }]);
    expect(torrent?.trackers).toEqual(["udp://tracker.example.org:1337/announce", "https://tracker.example.org/announce"]);
  });

  it("accepts long NIP-35 descriptions without confusing them with malformed metadata", () => {
    const longDescription = "NFO and dataset documentation ".repeat(500);
    const torrent = parseNip35Torrent({ ...validEvent, content: longDescription });
    expect(torrent?.description).toBe(longDescription);
    expect(torrent?.magnetUri).toContain("xt=urn:btih:");
  });

  it("accepts valid listings with more than 2,000 file tags while bounding displayed files", () => {
    const fileTags = Array.from({ length: 2_100 }, (_, index) => ["file", `part-${index}.bin`, "1"]);
    const torrent = parseNip35Torrent({
      ...validEvent,
      tags: [...validEvent.tags.filter(([name]) => name !== "file"), ...fileTags],
    });
    expect(torrent?.files).toHaveLength(500);
    expect(torrent?.magnetUri).toContain("xt=urn:btih:");
  });

  it("accepts public WebSocket tracker schemes and canonicalizes surrounding whitespace", () => {
    const torrent = parseNip35Torrent({
      ...validEvent,
      tags: [
        ...validEvent.tags.filter(([name]) => name !== "tracker"),
        ["tracker", "  wss://tracker.example.org/announce  "],
        ["tracker", "ws://tracker.example.org:8080/announce"],
      ],
    });
    expect(torrent?.trackers).toEqual([
      "wss://tracker.example.org/announce",
      "ws://tracker.example.org:8080/announce",
    ]);
    expect(torrent?.magnetUri).toContain("tr=wss%3A%2F%2Ftracker.example.org%2Fannounce");
  });

  it("rejects malformed UTF-16 in title without throwing", () => {
    const malformedTitle = "bad-" + String.fromCharCode(0xd800);
    expect(() => parseNip35Torrent({
      ...validEvent,
      tags: validEvent.tags.map((tag) => tag[0] === "title" ? ["title", malformedTitle] : tag),
    })).not.toThrow();
    expect(parseNip35Torrent({
      ...validEvent,
      tags: validEvent.tags.map((tag) => tag[0] === "title" ? ["title", malformedTitle] : tag),
    })).toBeNull();
  });

  it("rejects malformed UTF-16 in tracker URLs without throwing", () => {
    const malformedTracker = "https://tracker.example.org/" + String.fromCharCode(0xd800);
    expect(() => parseNip35Torrent({
      ...validEvent,
      tags: [...validEvent.tags, ["tracker", malformedTracker]],
    })).not.toThrow();
  });

  it("does not invent file size or trackers when they are absent", () => {
    const torrent = parseNip35Torrent({
      ...validEvent,
      tags: validEvent.tags.filter(([name]) => name !== "file" && name !== "tracker"),
    });
    expect(torrent?.files).toEqual([]);
    expect(torrent?.trackers).toEqual([]);
    expect(torrent?.magnetUri).toContain("magnet:?xt=urn:btih:");
  });
});
