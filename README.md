# Last.fm Rich Presence for Sunbird

Show your currently playing Last.fm track on Discord using [Sunbird](https://sunbird.tools/) / Discord Phoenix.

**v1.2.2 — stable** · [GPL-3.0-or-later](LICENSE) · No runtime dependencies

> [!WARNING]
> Unofficial, vibe-coded and unaudited. Developed primarily with ChatGPT, reviewed with ChatGPT and Claude, and tested by the maintainer. Discord prohibits client modifications in its [platform manipulation policy](https://discord.com/safety/platform-manipulation-policy-explainer). This plugin requires a modified client and undocumented Discord endpoints; use may result in account or application enforcement. [Discord terms](https://discord.com/terms). No platform approval is claimed.

[Install](#installation) · [Setup](#setup) · [Settings](#settings) · [Security](SECURITY.md) · [Privacy](PRIVACY.md) · [Releases & checksums](RELEASES.md) · [Changelog](CHANGELOG.md)

## Installation

Install [desktop Sunbird](https://github.com/sunbird-tools/sunbird/blob/b90101e0b25fc8cfc006fff6f94f1b57c03dcd0c/README.md), then open its plugin manager and select **Install Plugin from URL**:

```text
https://raw.githubusercontent.com/adriantechguy/sunbird-lastfm/9f912fe8c4fc3a6320d744eb3583e5672741cff9/lastfm-rich-presence.js
```

[Review pinned source](https://github.com/adriantechguy/sunbird-lastfm/blob/9f912fe8c4fc3a6320d744eb3583e5672741cff9/lastfm-rich-presence.js) · [Verify SHA-256 / roll back](RELEASES.md#verify-before-installing) · [Previous stable v1.2.1](https://raw.githubusercontent.com/adriantechguy/sunbird-lastfm/c43822b7e2367d6836660a451020af8af9d4ba79/lastfm-rich-presence.js)

SHA-256: `b7a03e5cd26d414b9ef2c5487d0853f8f0e68dd37598cb773bf5e1c69a2d606b`.

A commit pin prevents later branch changes from altering the file; the installer does not enforce its checksum. You can also import a verified local file. Never put credentials in an install URL.

**Upgrading:** Pause and clear presence, verify the activity is gone, then uninstall the old version before installing another.

## Setup

1. Enable the plugin and select **Create API key** ([Last.fm API account](https://www.last.fm/api/account/create)).
2. Enter your Last.fm username and API key using **Edit**. Never enter your password or shared secret.
3. Enable Discord activity sharing and **Publish Rich Presence**, then play music that scrobbles to Last.fm.
4. If needed, open **Diagnostics**.

> [!IMPORTANT]
> Since December 1, 2026, the key owner needs active Last.fm Pro for recent-track reads; free scrobble submission is a separate exception. [Official announcement](https://support.last.fm/t/api-update-pro-will-not-be-required-to-use-scrobbling-methods/121188) · [Manage keys](https://www.last.fm/api/accounts)

## Settings

| Setting | v1.2.2 defaults |
| --- | --- |
| Publish / profile sharing / descriptive track button | Off |
| Clickable metadata / listening status / elapsed timer | On |
| Share album covers | On (independently disable for logo-only or text-only presence) |
| Adaptive idle polling | Off |
| Application logo | On |
| Hide with other music / other activity | On / Off |
| Heading / status display | Song - artist / Heading |
| Refresh | 15 seconds |

Available intervals: **15, 30, 45, 60, 90, 120 seconds** (unsupported values, including legacy 16, fall back to 15). Optional adaptive idle polling raises the interval to at least 30s after 1 minute idle, 60s after 5 minutes and 120s after 15 minutes. It never shortens your selected interval; detecting resumed music may take longer. Privacy checks and clearing are independent of polling. Settings are ordered by setup, publishing, appearance and advanced controls. Custom headings support `{title}`, `{artist}` and `{album}`.

**Custom Discord application:** Enter your public Application ID from the [Developer Portal](https://discord.com/developers/applications), or leave it blank for the maintainer-owned default. Clear old presence, reload and resume. No token or client secret required. For the logo fallback, upload an authorized image to the selected application's Rich Presence Art Assets as `music-large` (optional `music-small`). Existing `lastfm-large`, `lastfm-small`, `lastfm` or `logo` assets are also recognized. If automatic discovery fails, enter that application's numeric logo asset ID in **Logo asset ID (optional)**. An application ID is not an asset ID. A manual asset must appear in the selected application's returned list; when verification is unavailable the plugin uses validated fallback assets or text. [Details](SECURITY.md#maintainer-application-assets).

### Additional publishing and diagnostic controls

| Control | Behavior |
| --- | --- |
| Generic listening privacy mode | Off by default; shares only a generic indicator and Last.fm homepage link; no cover, track details, profile or timer. |
| Temporary pause duration / Pause temporarily | 15, 30 or 60 minutes; observed settings edits, reload, session invalidation or clock discontinuity cancel automatic resume; fresh authorization before resuming. |
| Preview presence (sample) | Local text preview with fictional data, no API request or artwork fetch. |
| Connection status | Local, separate status of credentials, Last.fm, account verification and publication. |
| Remove credentials (guided) | Pauses, clears caches and guides manual removal; secret settings are read-only to plugins. |
| Copy safe diagnostics | Adds aggregate cache and scheduler counts; review before sharing. |

## Compatibility & troubleshooting

The v1.2.2 patch is promoted at the maintainer's request after regression testing; separate live desktop validation of this patch is not yet reported. Windows and macOS: the maintainer confirmed all 14 live validation checks for the final pinned v1.2.1 build on December 2, 2026, including artwork, logo, timer transitions, Invisible status, generic privacy mode, temporary pause, adaptive polling, activity conflicts, safe diagnostics, scrobbling, and recovery after interruption. The earlier v1.2.0 tests reported approximately 1–3 seconds of timer deviation; not a general accuracy guarantee. Linux desktop code is present but not live-tested; iOS/Android publishing is unsupported.

If activity is missing, check Last.fm key access, now-playing status, Discord sharing/Invisible status, pause and activity conflicts. Missing artwork falls back to an authorized application asset; if none is configured, Discord may show a generic placeholder. Check the Logo line in Diagnostics. Fully quit and restart Discord/Phoenix if newly uploaded assets do not appear. If a native operation stalls, reconnect or reload and verify clearing.

## Privacy & terms

Publishing is opt-in, with account and global privacy checks. No plugin telemetry, direct Discord token reads or profile scraping. The host stores masked settings without application-level encryption; the API key is sent over HTTPS in the Last.fm query. Per-server privacy and native clearing cannot be guaranteed.

Album covers are included by default and their validated URLs may be sent to Discord. Disable **Share album covers** to prevent new cover proxy requests. Use only authorized artwork; the application logo can also be disabled. **Copy safe diagnostics** exports fixed status labels locally without credentials, account identifiers, URLs or track names. Review before sharing. Use your own authorized key and artwork; Last.fm API usage must be non-commercial unless separately authorized (this does not restrict GPL software redistribution). [Last.fm API terms](https://www.last.fm/api/tos) and brand/approval requirements still need clarification. [Privacy policy and data removal](PRIVACY.md) · [Security details and limitations](SECURITY.md) · [Report a vulnerability privately](https://github.com/adriantechguy/sunbird-lastfm/security/advisories).

## Development

v1.2.2 fixes temporary-resume cancellation and preserves elapsed timing across selected cosmetic changes after a fresh matching track observation. 134 regression groups passed in all six native CI environments ([run 47026862739](https://github.com/adriantechguy/sunbird-lastfm/actions/runs/47026862739)). No new permissions, persistent data, dependencies or destinations. See [privacy details](PRIVACY.md#v122-maintenance-release).

v1.2.1 was the previous stable maintenance release: immediate listening-cache purging and local-display freshness checks, fail-closed malformed gateway frames and owner timeouts, strict boolean handling, stale callback guards, conservative temporary-pause recovery after clock jumps, and expanded source credential screening. The elapsed estimation algorithm, controls and permissions are unchanged. 129 regression groups passed in native CI ([run](https://github.com/adriantechguy/sunbird-lastfm/actions/runs/47021803285)); the maintainer completed all 14 live checks. The promoted runtime is byte-identical to the tested source. The final follow-up prevents obsolete artwork jobs from refilling a purged cache and masks artwork classifications in generic privacy mode, including silent settings edits. No major architectural rewrite.

v1.1.0 passed 96 regression groups on all six Windows/macOS/Ubuntu Node 22/24 CI jobs ([run](https://github.com/adriantechguy/sunbird-lastfm/actions/runs/47015280105)); the maintainer reported that the preview works. v1.2.0 adds optional generic listening privacy mode, temporary pause, sample preview, connection status, guided credential removal, conflict throttling, stricter owner and logo validation, LRU and expiry cleanup, and a source credential screen. **118 regression groups passed on all six native CI environments** ([run](https://github.com/adriantechguy/sunbird-lastfm/actions/runs/47018234269)). The maintainer completed all ten live checks. Stable promotion preserves the exact tested JavaScript bytes. The elapsed timer estimates short observed transitions (up to 30 seconds between successful polls), preserves timing through album metadata corrections, and resets after authorization loss or long interruptions. It cannot detect exact playback position, pauses, seeks or uninterrupted repeats. No extra API requests. See [benchmarking](BENCHMARKING.md).

Historically, v1.0.1 was a version-only patch of v1.0.0, which promotes the desktop-tested v0.4.4 implementation. The experimental playback timer is excluded. It adds stricter privacy, error handling, attribution, configurable polling and cached activity reuse. **83 mocked regression groups passed in an adapted V8 harness**; native Node.js and CI remain unverified. The version-bumped artifact has not been separately live-tested.

```sh
node tests/source-secrets.cjs
node --check lastfm-rich-presence.js
node tests/lastfm.test.cjs
```

Node.js 22+; no npm dependencies. CI is configured for Windows, macOS and Linux (Node 22/24).

## License & credits

[GPL-3.0-or-later](LICENSE), without warranty. Adapted from [Vencord MusicRichPresence](https://github.com/Vendicated/Vencord/blob/5ef41e5ad6b2a43dd0e29f5a7bc9e2e6cf83bde2/src/plugins/musicRichPresence/index.tsx), Copyright (c) 2022 Sofia Lima. Upstream authors: Rini, Ven, angelcube, RuiNtD, blahajZip, archeruwu. Thanks to Vencord contributors and Sunbird maintainers. Upstream notices and the complete GPLv3 text remain in the standalone JavaScript.

Not affiliated with or endorsed by Discord, Sunbird, Last.fm, Vencord or Equicord. All trademarks belong to their owners.
