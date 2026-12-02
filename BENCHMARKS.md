# Performance and upstream comparison

## Scope

Compared the v0.4.4 preview with [Vencord MusicRichPresence](https://github.com/Vendicated/Vencord/blob/5ef41e5ad6b2a43dd0e29f5a7bc9e2e6cf83bde2/src/plugins/musicRichPresence/index.tsx) and its [Last.fm backend](https://github.com/Vendicated/Vencord/blob/5ef41e5ad6b2a43dd0e29f5a7bc9e2e6cf83bde2/src/plugins/musicRichPresence/lastfm.ts) at commit `5ef41e5ad6b2a43dd0e29f5a7bc9e2e6cf83bde2` (main at review).

The Sunbird mock suite was run in an adapted V8 harness. The Vencord figures are a separate, source-derived scheduler model, **not execution of the complete Vencord plugin**. Assumptions: immediate first poll, fixed 16-second cadence, successful API reads, available track and cover, logo enabled, no conflicts unless noted. Asset helper calls are not HTTP request counts. Local Flux dispatches are not equivalent to native commands or Discord gateway frames. No live services, real CPU/RAM or bandwidth measurements.

## Unchanged listening, simulated ten minutes

| Metric | Sunbird before optimization (30s) | Sunbird after (30s) | Vencord model (16s) |
| --- | ---: | ---: | ---: |
| Last.fm polls | 20 | 20 | 38 |
| Activity builds | 20 | 7 | 38 |
| Native presence calls / local dispatches (different mechanisms) | 1 | 1 | 38 |
| Discord REST identity checks | 5 | 5 | Not modeled |
| Discord REST privacy checks | 18 | 18 | Not modeled |
| Sunbird artwork proxy / named asset HTTP calls | 1 / 1 | 1 / 1 | Not comparable |

At 15 seconds: Sunbird 40 polls, 40 builds before and 8 after (80% fewer builds). At 30 seconds: 65% fewer builds. Identical metadata is reused for up to a 60-second rebuild threshold; actual rebuild occurs on the next eligible poll. Track/art changes, settings and privacy invalidation still trigger fresh work. The serialized activity comparison key is cached per build rather than serialized on each loop.

Over 24 simulated hours with hourly track changes, Sunbird recorded 2,881 Last.fm polls, 692 REST identity checks, 2,490 privacy checks and 25 native calls. Vencord's ideal 16-second scheduler yields 5,400 Last.fm polls. Sunbird's additional REST checks mean lower Last.fm traffic does **not** prove lower total network traffic.

## Edge cases

- Stalled API for 120 seconds: Sunbird mock started 1 request; Vencord's fixed-cadence model schedules 8 starts without an explicit in-flight guard in the reviewed plugin. Other host layers may affect actual behavior.
- Existing conflicting listening activity: Vencord checks PresenceStore before fetching; modeled 0 Last.fm requests in ten minutes. Sunbird mock still polled 20 times and requested 6 native updates, while preserving the conflict. This is an upstream advantage; reliable pre-fetch conflict detection requires verified Phoenix state support.
- Vencord uses its host's Flux and PresenceStore; Sunbird uses explicit account checks and a gateway hook. The implementations are not interchangeable.
- Vencord offers ListenBrainz and public-profile scraping fallback. Sunbird intentionally requires a valid Last.fm API key and does not scrape profiles.

## Verification

Run `node tests/lastfm.test.cjs` for the unchanged-track reuse, artwork recovery and changed-art regressions, plus the broader suite. This comparison is a simulation, not a claim of superiority, security certification or actual desktop performance.
