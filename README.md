# Last.fm Rich Presence for Sunbird

Show your currently playing Last.fm track on Discord using [Sunbird](https://sunbird.tools/) / Discord Phoenix.

**v0.4.4 — ready for desktop validation** · Stable fallback: v0.4.3 · [GPL-3.0-or-later](LICENSE) · No runtime dependencies

> [!WARNING]
> Unofficial, vibe-coded and unaudited. Developed primarily with ChatGPT, reviewed with ChatGPT and Claude, and tested by the maintainer. Modified clients may violate [Discord's Terms of Service](https://discord.com/terms); use at your own risk.

[Install](#installation) · [Setup](#setup) · [Settings](#settings) · [Security](SECURITY.md) · [Releases & checksums](RELEASES.md) · [Changelog](CHANGELOG.md)

## Installation

Install [desktop Sunbird](https://github.com/sunbird-tools/sunbird/blob/b90101e0b25fc8cfc006fff6f94f1b57c03dcd0c/README.md), then open its plugin manager and select **Install Plugin from URL**:

```text
https://raw.githubusercontent.com/adriantechguy/sunbird-lastfm/fcc3831db495022beeadc6e968e9ae4ae70d3f56/lastfm-rich-presence.js
```

[Review pinned source](https://github.com/adriantechguy/sunbird-lastfm/blob/fcc3831db495022beeadc6e968e9ae4ae70d3f56/lastfm-rich-presence.js) · [Verify SHA-256 / roll back](RELEASES.md#verify-before-installing) · [Stable v0.4.3](https://raw.githubusercontent.com/adriantechguy/sunbird-lastfm/54bb08e87304a9ffb9f97c0906e32ee75fe6ba2a/lastfm-rich-presence.js)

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

| Setting | v0.4.4 defaults |
| --- | --- |
| Publish / profile sharing / descriptive track button | Off |
| Clickable metadata / listening status / elapsed timer | On |
| Album cover | Automatic when available |
| Application icon | On |
| Hide with other music / other activity | On / Off |
| Heading / status display | Song - artist / Heading |
| Refresh | 15 seconds |

Available intervals: **15, 30, 45, 60, 90, 120 seconds** (unsupported values, including legacy 16, fall back to 15). Privacy checks and clearing are independent of polling. Settings are ordered by setup, publishing, appearance and advanced controls. Custom headings support `{title}`, `{artist}` and `{album}`.

**Custom Discord application:** Enter your public Application ID from the [Developer Portal](https://discord.com/developers/applications), or leave it blank for the maintainer-owned default. Clear old presence, reload and resume. No token or client secret required. Optional authorized assets: `music-large` and `music-small`. [Details](SECURITY.md#maintainer-application-assets).

## Compatibility & troubleshooting

Windows and macOS: v0.4.3 confirmed working on December 2, 2026. Linux desktop code is present but not live-tested; iOS/Android publishing is unsupported. v0.4.4 live testing is pending; v0.4.3 remains the recommended stable version on main.

If activity is missing, check Last.fm key access, now-playing status, Discord sharing/Invisible status, pause and activity conflicts. Missing artwork falls back to an application asset or text. If a native operation stalls, reconnect or reload and verify clearing.

## Privacy & terms

Publishing is opt-in, with account and global privacy checks. No plugin telemetry, direct Discord token reads or profile scraping. The host stores masked settings without application-level encryption; the API key is sent over HTTPS in the Last.fm query. Per-server privacy and native clearing cannot be guaranteed.

Album covers are included automatically when available and their validated URLs may be sent to Discord. If you cannot authorize this use, leave publishing disabled. Use your own authorized key and artwork; non-commercial use unless separately authorized. [Last.fm API terms](https://www.last.fm/api/tos) and brand/approval requirements still need clarification. [Security details and limitations](SECURITY.md) · [Report a vulnerability privately](https://github.com/adriantechguy/sunbird-lastfm/security/advisories).

## Development

v0.4.4 is finalized for maintainer validation on this branch; stable promotion is pending. It adds stricter privacy, error handling, attribution, configurable polling and cached activity reuse. **78 mocked regression groups passed in an adapted V8 harness**; native Node.js, CI and live v0.4.4 results remain unverified.

```sh
node --check lastfm-rich-presence.js
node tests/lastfm.test.cjs
```

Node.js 22+; no npm dependencies. CI is configured for Windows, macOS and Linux (Node 22/24).

## License & credits

[GPL-3.0-or-later](LICENSE), without warranty. Adapted from [Vencord MusicRichPresence](https://github.com/Vendicated/Vencord/blob/5ef41e5ad6b2a43dd0e29f5a7bc9e2e6cf83bde2/src/plugins/musicRichPresence/index.tsx), Copyright (c) 2022 Sofia Lima. Upstream authors: Rini, Ven, angelcube, RuiNtD, blahajZip, archeruwu. Thanks to Vencord contributors and Sunbird maintainers. Upstream notices remain in source.

Not affiliated with or endorsed by Discord, Sunbird, Last.fm, Vencord or Equicord. All trademarks belong to their owners.
