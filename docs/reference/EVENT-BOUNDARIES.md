# Nostr event boundaries in sip-01-core

This library implements SIP-01 and may provide adapters for adjacent Nostr event families. It must not collapse those formats into one schema or make optional NIPs mandatory for every host application.

## Event-family responsibilities

| Kind | Contract | Meaning | Core-library rule |
|---|---|---|---|
| **2003** | [NIP-35](https://github.com/nostr-protocol/nips/blob/master/35.md) | Torrent listing metadata and magnet-construction inputs. | Treat as a NIP-35 artifact listing. An application such as Orbstr may use it for torrent-distributed models and datasets, but kind 2003 is not AI-specific. |
| **39697** | [SIP-01](https://github.com/SIP-01/SIP-01/blob/main/public/spec/SIP-01.md) | Signed web-index observation. | Protocol-critical implementation in `src/protocol/`. Preserve byte compatibility for `d`, `u`, `x` and schema `v: "1"`. |
| **39698** | [SIP-01 companion capability profile](../guides/capability-discovery.md) | Addressable provider capability announcement. | Optional discovery adapter in `src/discovery/`. It is not kind 39697 and is not an accepted NIP. |
| **31990** | [NIP-89](https://github.com/nostr-protocol/nips/blob/master/89.md) | Addressable application-handler information for supported Nostr event kinds. | If implemented, parse as NIP-89 handler metadata; `k` describes handled Nostr kinds. Do not treat it as a generic agent manifest. |
| **31989** | [NIP-89](https://github.com/nostr-protocol/nips/blob/master/89.md) | User recommendation of a handler. | If implemented, preserve it as a recommendation signal, not capability data or trust proof. |

## Dependency direction

- `src/protocol/` owns only the byte-critical SIP-01 kind-39697 contract.
- `src/discovery/` owns the optional kind-39698 companion profile. It may use Nostr primitives, but it must not change the kind-39697 schema or hashing.
- NIP-35 and NIP-89 support, if added, belongs in isolated adapters with their own parsers, validators and tests. Do not import their semantics into `src/protocol/webIndex.ts`.
- Host applications choose which adapters and relay queries to enable. The core must not silently require every relay to support every NIP.

## Interoperability and safety

A web observation, capability announcement, torrent listing and application-handler record answer different questions. Preserve the original event kind, author, signature, timestamps, tags and source provenance when adapting them into application-level models.

Discovery is not authorization. A valid signature does not establish that a torrent is safe, a model is competent, a handler is trustworthy, an endpoint is safe to contact, or a caller has approved execution or payment. Keep prompts, credentials, private inputs, model bytes, job results and settlement state outside public discovery events.

## Allocation status

NIP-35 kinds 2003 and NIP-89 kinds 31989/31990 are defined by their respective NIPs. SIP-01 kind 39697 and companion kind 39698 remain project allocations and must be labelled draft/unregistered unless upstream registry status changes. The companion profile's recorded registry check is dated 2026-11-17; re-check the [NIPs repository](https://github.com/nostr-protocol/nips) and [kind registry](https://github.com/nostr-protocol/registry-of-kinds) before release.
