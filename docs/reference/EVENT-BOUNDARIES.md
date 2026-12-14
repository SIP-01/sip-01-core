# Nostr event boundaries in sip-01-core

This library implements SIP-01 and may provide adapters for adjacent Nostr event families. It must not collapse those formats into one schema or make optional NIPs mandatory for every host application.

## Event-family responsibilities

| Kind | Contract | Meaning | Core-library rule |
|---|---|---|---|
| **2003** | [NIP-35](https://github.com/nostr-protocol/nips/blob/master/35.md) | Torrent listing metadata and magnet-construction inputs. | Optional structural adapter in `src/discovery/nip35.ts`; applications may use it for general torrent search or specialize it for model/dataset catalogues. Kind 2003 is not AI-specific. |
| **39697** | [SIP-01](https://github.com/SIP-01/SIP-01/blob/main/public/spec/SIP-01.md) | Signed web-index observation. | Protocol-critical implementation in `src/protocol/`. Preserve byte compatibility for `d`, `u`, `x` and schema `v: "1"`. |
| **39698** | [SIP-01 companion capability profile](../guides/capability-discovery.md) | Addressable provider capability announcement. | Optional discovery adapter in `src/discovery/`. It is not kind 39697 and is not an accepted NIP. |
| **31990** | [NIP-89](https://github.com/nostr-protocol/nips/blob/master/89.md) | Addressable application-handler information for supported Nostr event kinds. | If implemented, parse as NIP-89 handler metadata; `k` describes handled Nostr kinds. Do not treat it as a generic agent manifest. |
| **31989** | [NIP-89](https://github.com/nostr-protocol/nips/blob/master/89.md) | User recommendation of a handler. | If implemented, preserve it as a recommendation signal, not capability data or trust proof. |

## Dependency direction

- `src/protocol/` owns only the byte-critical SIP-01 kind-39697 contract.
- `src/discovery/` owns the optional kind-39698 companion profile. It may use Nostr primitives, but it must not change the kind-39697 schema or hashing.
- NIP-35 support lives in the isolated `src/discovery/nip35.ts` adapter with its own parser and tests. It validates structure and builds a magnet URI; callers must separately verify event signatures and apply their own content policy. NIP-89 support, if added, belongs in a separate adapter. Do not import either family into `src/protocol/webIndex.ts`.
- Host applications choose which adapters and relay queries to enable. The core must not silently require every relay to support every NIP.

## Interoperability and safety

A web observation, capability announcement, torrent listing and application-handler record answer different questions. Preserve the original event kind, author, signature, timestamps, tags and source provenance when adapting them into application-level models.

Discovery is not authorization. A structurally valid NIP-35 listing is not proof of a valid signature, safe torrent payload, safe tracker, legitimate publisher or permitted download. A valid signature does not establish that a model is competent, a handler is trustworthy, an endpoint is safe to contact, or a caller has approved execution or payment. Keep prompts, credentials, private inputs, model bytes, job results and settlement state outside public discovery events.

## Allocation status

NIP-35 kinds 2003 and NIP-89 kinds 31989/31990 are defined by their respective NIPs. SIP-01 kind 39697 and companion kind 39698 remain project allocations and must be labelled draft/unregistered unless upstream registry status changes. The companion profile's recorded registry check is dated 2026-11-17; re-check the [NIPs repository](https://github.com/nostr-protocol/nips) and [kind registry](https://github.com/nostr-protocol/registry-of-kinds) before release.
