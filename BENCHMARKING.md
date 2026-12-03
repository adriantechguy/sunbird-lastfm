# Benchmarking

## Repeatable synthetic comparison (December 2, 2026)

The same simulated Phoenix runtime and fake clock were used with pinned v1.0.1, v1.1.0 and v1.2.0 implementations. No real accounts, credentials, Discord traffic, or Last.fm requests were used. Mocked requests and native commands are counted, not measured network bytes or OS resource use.

| Scenario | v1.0.1 | v1.1.0 | v1.2.0 |
| --- | ---: | ---: | ---: |
| Thirty minutes idle, adaptive mode enabled where supported: Last.fm requests | 120 | 30 | 30 |
| Ten minutes of another listening activity, unchanged track: native commands | 5 | 5 | 5 |
| Ten minutes of another listening activity, track changes every 15s: native commands | 20 | 20 | 9 |
| Same rapid-change scenario: Last.fm requests including initial setup | 42 | 42 | 42 |

The 55% reduction in rapid-conflict native commands does not establish an overall CPU or bandwidth reduction. Adaptive polling is opt-in; after extended inactivity it can delay detection of resumed playback. The v1.2.0 24-hour default-interval regression simulation counted 5,760 Last.fm reads, 720 REST identity reads, 2,880 REST privacy reads, 24 artwork proxy requests and 24 native presence commands with hourly track changes. Results depend on the simulated host and settings.

The final v1.2.1 maintenance release reproduced the same 24-hour default-interval counts (5,760 Last.fm reads, 720 REST identity reads, 2,880 REST privacy reads, 24 artwork proxy requests and 24 native commands) in the native regression suite ([run 47021803285](https://github.com/adriantechguy/sunbird-lastfm/actions/runs/47021803285)). The 30-minute adaptive-idle regression counted 32 reads including resumed playback, compared with 120 fixed-interval reads. The maintainer confirmed all 14 live functional checks; this does not establish measured CPU, RAM, battery or network-byte improvements.

The v1.2.2 regression simulation retains the same 24-hour request counts and adaptive-idle counts as v1.2.1. 134 regression groups passed in all six native CI environments ([run 47026862739](https://github.com/adriantechguy/sunbird-lastfm/actions/runs/47026862739)). No physical-resource measurements or new live desktop test results are claimed.

## Actual desktop A/B procedure

1. On each OS, record the exact client, runtime, plugin version/commit, device, power mode, and refresh settings. Close unrelated apps and use the same authorized Last.fm test account and comparable playlists.
2. Measure a clean baseline with the plugin disabled, then each version individually. Clear and verify old presence before switching; never run competing versions together. For Vencord use its own supported Discord host and MusicRichPresence; record host/version differences and its polling cadence. Host-to-host CPU/RAM numbers are not directly attributable to plugins.
3. Run each condition for at least 15 minutes, ideally three repeated runs with a warm-up. Use steady playback, normal track changes, an idle interval, and a conflicting listening activity. Repeat with artwork on/off and adaptive polling explicitly labeled.
4. Use Activity Monitor on macOS, Task Manager or Performance Monitor on Windows, and equivalent system tools on Linux to record CPU time, resident memory, wakeups where available and network bytes. Measure the entire relevant client process tree consistently. Record idle baseline and delta, median and range. Use plugin diagnostic counters for context; they do not measure OS-level usage.
5. Measure track-change latency and artwork appearance from the same reference event, and validate stop, Invisible, account switching and resume. Do not capture full request URLs, tokens, account IDs, track history or raw logs. Share only aggregate counters after review.

No live CPU, RAM, battery, network-byte or Vencord A/B benchmark has yet been performed. The host implementations and platforms differ, so do not claim comparative resource savings without measurements.

## Local verification

Run `node tests/source-secrets.cjs`, `node --check lastfm-rich-presence.js` and `node tests/lastfm.test.cjs` on the candidate. The credential-pattern screen is deliberately narrow; it is not a comprehensive secret audit.
