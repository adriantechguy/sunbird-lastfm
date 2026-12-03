# Changelog

Notable changes to the plugin are recorded here. Documentation-only changes do not increment the plugin version.

## 1.2.2 — Maintenance release (2026-12-02)

- Cancel automatic temporary-pause resume after observed settings changes, including silent edits, or account/session invalidation. Retain manual pause and require explicit enable/resume with fresh authorization. Unobservable edits that revert between checks cannot be detected.
- Preserve elapsed timing across selected cosmetic changes only when a fresh, authorized observation confirms the same artist/title within the polling window. Purge or expire the timing seed on sensitive changes, outage, pause or privacy loss. No new API methods, permissions, persistent data or dependencies.
- Correct outdated cover-sharing and manual asset verification documentation; archive the exact v1.2.1 stable source and update the pinned privacy policy.
- Add five targeted regression groups. 134 regression groups passed in all six native CI environments ([run 47026862739](https://github.com/adriantechguy/sunbird-lastfm/actions/runs/47026862739)). Promoted at the maintainer's request; live validation of the new patch is not yet reported.

## 1.2.1 — Stable maintenance release (2026-12-02)

- Purge listening state immediately on settings changes and suppress stale track information in local diagnostics and commands, including silent edits.
- Block new Last.fm reads on unknown or malformed outgoing gateway frames until a supported visible frame or renewed session and authorization.
- Immediately revoke cached authorization on owner timeout or mismatch; preserve lane deduplication and require verified owner identity for clearing.
- Validate boolean settings explicitly; malformed privacy-mode values default to generic activity, and optional metadata disclosure requires explicit true.
- Guard stale artwork/native callbacks and unloaded controls; release local pending-operation bookkeeping on unload without claiming host cancellation.
- Keep a temporary pause manual after a detected clock discontinuity; cap and validate retry delays and preserve existing rate deadlines.
- Consolidate reset logic, isolate artwork guard scope and clarify subsystem boundaries; retain the single-file format and unchanged timer algorithm.
- Reject stale cache writes after listening-state purges, including API outages; hide artwork classifications and status labels in generic privacy mode (including immediate local diagnostic export after silent edits).
- Extend offline credential-pattern screening, add synthetic detector self-tests and eleven regression groups including deterministic malformed-input sequences. 129 regression groups passed in native CI (run 47021803285); the maintainer confirmed all 14 live desktop validation checks. Promoted the exact tested source without runtime changes. Archived v1.2.0 and the superseded pinned v1.2.1 pre-cache-fix preview.

## 1.2.0 — Stable (2026-12-02)

- Add opt-in generic listening mode, sample-only local preview, connection status and temporary pause (15/30/60 minutes); reload remains paused when the local flag is saved.
- Guide credential removal without claiming to modify read-only Sunbird secret settings.
- Immediately invalidate authorization on publication-owner mismatch; tighten unsigned snowflake validation and require manual logo asset membership in the selected application.
- Bound conflict probes while preserving unrelated activity; use capped retry jitter, least-recently-used cache eviction and periodic expired-entry cleanup.
- Minimize retained listening/credential references and add aggregate privacy-safe performance diagnostics.
- Add adversarial tests and an offline credential-pattern screen for current and archived plugin files. No new runtime permissions or dependencies.
- Refine approximate elapsed timing using short consecutive successful polls; retain timing through album/artwork corrections, reset after interruptions, reject future/invalid local timestamps, and keep generic mode timer-free. Add eight timer regression groups without additional API requests.
- 118 regression groups passed on all six native CI environments (run 47018234269). The maintainer completed all ten live checks on macOS and Windows, including scrobbling and timer behavior. Promoted the exact tested source without runtime changes; archived v1.0.1, v1.1.0 and pre-timer v1.2.0.

## 1.1.0 — Preview (2026-12-02)

- Add opt-in adaptive idle polling; preserve selected active interval and independent privacy checks.
- Allow distinct-track publication after a 15-second floor following observed success; preserve normal 30-second retry/artwork pacing.
- Resolve artwork asynchronously with one worker and latest queued request; reject stale results and avoid negative caching of busy lanes.
- Add independent album-cover opt-out and explicit local privacy-safe diagnostic export.
- Clear cached listening state on privacy loss, pause and clock discontinuity; block polling after observed Invisible/offline status. Use opaque publication generations and handle concurrent owner checks.
- Reduce idle scheduler iterations; retain approximate elapsed timer and simplify Sunbird description without removing license notices.
- 96 regression groups passed in native Node 22/24 on Windows, macOS and Ubuntu; maintainer reported the preview working. No CPU/battery measurements.

## 1.0.1 — Stable (2026-12-02)

- Version-only patch; no changes to runtime behavior or settings.
- List the tested 0.4.4-hardened snapshot in RELEASES.md, preserving the original 0.4.4 metadata, and retain v1.0.0 for rollback.
- All 83 mocked regression groups passed in the adapted V8 harness. Native CI and separate live testing of this patch remain unverified.

## 1.0.0 — Stable (2026-12-02)

- Default refresh is 15 seconds; options are 15, 30, 45, 60, 90 and 120 seconds. Legacy 16-second and invalid values fall back to 15.
- Harden privacy, account verification, cached and in-flight settings changes, encoded credential reflection, response validation and rate-limit handling.
- Prioritize safe clearing, improve diagnostics and stop polling if the presence hook cannot register.
- Link catalogue attribution; resolve album artwork automatically using up to two validated API image URLs, with application-icon/text fallback. Remove the legacy artwork toggle; retain other supported preferences.
- Reuse unchanged activity temporarily and cache its comparison key; retain artwork recovery and track changes.
- Reorder and clarify settings; avoid network checks without valid credentials and retry incomplete application assets after five minutes.
- Improve same-application logo resolution, recognize alternate asset names, and support an optional numeric logo asset ID.
- Embed the full GPLv3 license in the standalone script; add a privacy policy and settings shortcut, and clarify service restrictions.
- Consolidate README; configure cross-platform regression CI and Dependabot. Document restarting Discord to refresh cached assets.
- 83 mocked regression groups passed in an adapted V8 harness. Native Node.js and CI remain unverified. Maintainer confirmed the v0.4.4 candidate on Windows and macOS, including logo display after restart, listening updates and Invisible-status clearing/recovery. v1.0.0 changes only version identifiers from the tested candidate; the experimental timer is excluded.

## 0.4.3 — Stable fallback

- Add an optional editable public Discord application ID; blank retains the built-in default.
- Validate IDs, bind the chosen application for each load, and pause/clear on changes before reload. Preserve privacy checks and fixed network hosts.
- Use the selected application consistently for presence, asset lookup and proxy requests. Diagnostics reports selection status without printing the custom value.
- 49 mocked regression groups passed. On December 2, 2026, the maintainer confirmed that the new settings were visible and Last.fm listening activity continued working on Windows and macOS. Promoted to main without executable changes.

## 0.4.2 — GitHub shortcut preview

- Notice-only revision: remove maintainer-specific copyright line; upstream notices and GPL terms retained. No runtime changes.

- Add a View on GitHub button to plugin settings with fixed public URL and clipboard/manual fallback.
- Consolidate README; retain detailed security and release verification documentation.
- 45 mocked regression groups passed; Rich Presence publishing logic and permissions unchanged. Superseded by v0.4.3.

## 0.4.1 — Review follow-up preview

- Verify Last.fm's official November 26 API announcement; clarify that read access requires Pro for the key owner, unlike exempt scrobbling methods.
- Use Last.fm capitalization and link back to Last.fm even with optional activity buttons disabled.
- Remove ALM, LRM, RLM, BOM and bidirectional formatting controls while preserving emoji joiners.
- Guard post-unload event callbacks and call optional listener removers; isolate cleanup errors.
- Retain fixed maintainer application ID and independent REST identity verification for account safety.
- Expand GPL notices, source attribution, security documentation, pinned upstream references and checksum limitations.
- All 42 local mocked regression groups passed. Superseded by v0.4.3.

## 0.4.0 — Development preview

- Replace the borrowed MusicRichPresence application ID with the maintainer's own application ID.
- Remove public-profile HTML scraping and its setting, including for upgraded installations with the old preference enabled.
- Keep API-provided album artwork. Use optional original or authorized `music-large` / `music-small` application assets, or fall back to text when artwork is unavailable.
- Strengthen text length and Unicode handling; reject reflected Last.fm API keys in parsed responses and activity data.
- Extend mocked tests to cover missing assets, credential-containing errors, credential reflection, Unicode boundaries and legacy scraping settings.
- Preserve the existing account binding, opt-in publishing, activity-sharing safeguards, buttons, backoff and API setup shortcut.
- Include full upstream author attribution inside the JavaScript and clarify modified-client risk, data handling, service terms and supply-chain limitations.
- All 38 local mocked regression groups passed. The maintainer subsequently reported live Rich Presence and album artwork working with the new application; exact environment and named assets were not verified.

## 0.3.9 — Previous tested version

- Adopt GPL-3.0-or-later and retain upstream attribution; notice-only revision.

- Add a user-triggered **Create API key** shortcut with a fixed official Last.fm HTTPS destination and clipboard/manual URL fallback.
- Explain Last.fm's December 2026 Pro requirements. No change to Rich Presence publishing logic or permissions.
- 33 mocked test groups passed. Maintainer reports v0.3.9 working on Windows 11 26H2 and macOS 27.3 beta on December 2, 2026. Other compatible desktop builds remain unverified.

## 0.3.8 — Experimental

- Adopt GPL-3.0-or-later with the complete license and dated upstream attribution notices; no runtime changes.

### Reliability and efficiency

- Stop all network polling on unsupported mobile platforms; pause Last.fm polling when activity authorization is unavailable.
- Separate cached account, REST identity and activity-sharing checks. Recheck REST identity about every two minutes instead of every 30 seconds, while preserving the existing privacy-check interval and fail-closed behavior.
- Avoid authorization invalidation on unrelated same-account profile updates. Settings events remain best effort; periodic checks remain necessary.
- Deduplicate account lookups across polling and native publishing. Recover when a stalled operation settles, without issuing a clear on an unknown account.
- Retry unexpected task failures with capped backoff. Retry native commands that produced no frame at a slower pace after the initial retry budget.
- Report pending-operation ages in diagnostics and preserve native activities from other sources.
- Prefer validated canonical Last.fm track URLs to preserve service-specific escaping.

### Security and testing

- Pin installation links to exact commits and publish SHA-256 checksums in [RELEASES.md](RELEASES.md).

- Retain artwork allowlists, masked settings, account binding, opt-in publishing, activity conflict checks, and the established Rich Presence payload.
- Clarify local JSON credential storage, host-level logging limits, cached authorization, and the external application ID dependency.
- All 30 local mocked regression test groups passed, including indefinitely stalled identity lookup and automatic clearing after a slow lookup settles. Maintainer reported v0.3.8 working on Windows on December 2, 2026.
- True cancellation of stalled host operations, guaranteed remote clearing, and precise elapsed playback time are not available through the verified APIs.

## 0.3.7

### Settings and usability

- Masked the Last.fm username and API key using the host's secret fields.
- Removed manual Discord account and application ID settings.
- Simplified settings labels and controls.
- Made desktop publishing automatic when publishing is enabled and authorization succeeds.
- Combined refresh and artwork-cache controls.

### Security and reliability

- Improved handling of authorization failures and stale activity.
- Retained automatic account binding, activity-sharing checks, request deadlines and retry limits.
- Expanded mocked regression coverage.

### Compatibility

- Preserved the existing artwork fallback, activity metadata and legacy button format.
- Live verification of this version is still pending. Mobile publishing is unsupported.
