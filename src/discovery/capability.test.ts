import { describe, expect, it } from "vitest";
import { suggestCapabilities } from "../ai/capabilityPlugin";
import { buildCapabilityEvent, matches, parseCapabilityEvent } from "./capability";

describe("kind 39698 capability announcements", () => {
  it("round-trips without using kind 39697 fields", () => {
    const draft = buildCapabilityEvent({
      id: "echo-tool",
      name: "Echo",
      summary: "Returns text",
      role: "tool",
      protocols: ["mcp" as const],
      capabilities: ["echo", "text"],
      price: "free",
      endpoint: "https://example.com/mcp",
    });
    expect(draft?.kind).toBe(39698);
    expect(draft?.tags.find((tag) => tag[0] === "u")).toBeUndefined();
    const parsed = parseCapabilityEvent(
      {
        kind: draft!.kind,
        content: draft!.content,
        tags: draft!.tags,
        created_at: draft!.created_at,
        pubkey: "a".repeat(64),
      },
      "relay",
    );
    expect(parsed?.name).toBe("Echo");
    expect(parsed?.role).toBe("tool");
  });

  it("rejects javascript endpoints", () => {
    expect(
      buildCapabilityEvent({
        id: "bad",
        name: "X",
        summary: "Y",
        role: "tool",
        protocols: ["http"],
        capabilities: [],
        price: "free",
        endpoint: "javascript:alert(1)",
      }),
    ).toBeNull();
  });

  it("suggests a free echo tool without calling it", () => {
    const hits = suggestCapabilities("echo some text for free", [
      {
        name: "Echo",
        summary: "Returns text",
        role: "tool",
        protocols: ["mcp"],
        capabilities: ["echo", "text"],
        price: "free",
      },
    ]);
    expect(hits[0]?.name).toBe("Echo");
    expect(hits[0]!.score).toBeGreaterThan(0);
  });
});


describe("NIP-40 capability expiration", () => {
  const base = {
    id: "temporary-tool",
    name: "Temporary",
    summary: "Short-lived test provider",
    role: "tool" as const,
    protocols: ["mcp" as "mcp"],
    capabilities: ["test"],
    price: "free" as const,
  };

  it("publishes only future integer expiration timestamps", () => {
    const event = buildCapabilityEvent(
      { ...base, protocols: ["mcp", "mcp"], expiration: 2_000 },
      1_000,
    );
    expect(event?.tags.filter(([name]) => name === "proto")).toEqual([["proto", "mcp"]]);
    expect(event?.tags.find(([name]) => name === "expiration")).toEqual(["expiration", "2000"]);

    expect(buildCapabilityEvent({ ...base, expiration: 1_000 }, 1_000)).toBeNull();
    expect(buildCapabilityEvent({ ...base, expiration: 1_000.5 }, 1_000)).toBeNull();
  });

  it("parses a valid expiration and excludes the listing at and after expiry", () => {
    const event = buildCapabilityEvent({ ...base, expiration: 2_000 }, 1_000)!;
    const parsed = parseCapabilityEvent(
      {
        kind: event.kind,
        content: event.content,
        tags: event.tags,
        created_at: event.created_at,
        pubkey: "b".repeat(64),
      },
      "relay",
    );

    expect(parsed?.expiration).toBe(2_000);
    expect(matches(parsed!, { text: "" }, 1_999)).toBe(true);
    expect(matches(parsed!, { text: "" }, 2_000)).toBe(false);
    expect(matches(parsed!, { text: "" }, 2_001)).toBe(false);
  });

  it("rejects malformed, duplicate and unsafe expiration tags", () => {
    const event = buildCapabilityEvent({ ...base, expiration: 2_000 }, 1_000)!;
    const parse = (tags: string[][]) => parseCapabilityEvent(
      {
        kind: event.kind,
        content: event.content,
        tags,
        created_at: event.created_at,
        pubkey: "c".repeat(64),
      },
      "relay",
    );

    expect(parse([...event.tags, ["expiration", "3000"]])).toBeNull();
    expect(parse(event.tags.map((tag) =>
      tag[0] === "expiration" ? ["expiration", "2e3"] : tag,
    ))).toBeNull();
    expect(parse(event.tags.map((tag) =>
      tag[0] === "expiration" ? ["expiration", "9007199254740992"] : tag,
    ))).toBeNull();
  });
});
