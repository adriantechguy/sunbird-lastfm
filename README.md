# Last.fm Rich Presence for Sunbird

Show your currently playing Last.fm track on Discord using [Sunbird](https://sunbird.tools/) / Discord Phoenix.

**Current version: v0.4.3 · Windows and macOS tested** · [GPL-3.0-or-later](LICENSE) · No external dependencies

> [!WARNING]
> **Vibe-coded and unaudited.** This unofficial plugin was primarily developed using ChatGPT, with code and security reviews by ChatGPT and Claude, and iterative testing and feedback from the maintainer. It has mocked regression coverage, not an independent professional security audit. Use at your own risk.
>
> **Modified client.** Requires Sunbird-patched desktop Phoenix, not the official Discord client. Unauthorized client modifications may violate [Discord's Terms of Service](https://discord.com/terms) and lead to account enforcement.

[Install](#installation) · [Setup](#setup) · [Compatibility](#compatibility) · [Security](SECURITY.md) · [Versions and checksums](RELEASES.md) · [Changelog](CHANGELOG.md)

## Features

- Automatically publishes, updates and clears listening activity.
- Track, artist, album artwork, optional application icon and approximate elapsed timer.
- Custom activity headings, clickable metadata and optional profile/track buttons.
- Opt-in publishing, automatic account binding, privacy checks and retry limits.
- Create API key shortcut; **View on GitHub** shortcut to the public source repository.

## Installation

Use the desktop Sunbird build ([installation instructions](https://github.com/sunbird-tools/sunbird/blob/b90101e0b25fc8cfc006fff6f94f1b57c03dcd0c/README.md)); mobile Rich Presence is unsupported.

1. Open Sunbird's plugin manager and select **Install Plugin from URL**.
2. Paste the commit-pinned installation URL:

```text
https://raw.githubusercontent.com/adriantechguy/sunbird-lastfm/54bb08e87304a9ffb9f97c0906e32ee75fe6ba2a/lastfm-rich-presence.js
```

[Review the pinned source](https://github.com/adriantechguy/sunbird-lastfm/blob/54bb08e87304a9ffb9f97c0906e32ee75fe6ba2a/lastfm-rich-presence.js) · [Download and verify SHA-256](RELEASES.md#verify-before-installing)

You can also import the verified local JavaScript file. A commit pin prevents later branch updates from changing the selected file; the installer does not enforce the published checksum. See [RELEASES.md](RELEASES.md) for checksums, integrity limitations and rollback versions. Never add credentials to an installation URL.

**Upgrading:** Select **Pause and clear presence**, confirm the old activity is gone, and uninstall the old version before installing another. Do not run multiple versions together.

v0.4.3 is the recommended version. The maintainer confirmed that the new settings are present and Last.fm listening activity continues to work on Windows and macOS. It also has 49 passing mocked regression groups.

## Setup

1. Enable the plugin. Select **Create API key** or visit [Last.fm's API account page](https://www.last.fm/api/account/create).
2. Enter an application name and description, such as `Sunbird Last.fm Rich Presence`. Complete any required fields.
3. Use **Edit** to enter your Last.fm username and API key. Never enter your password or shared secret. [Manage existing keys](https://www.last.fm/api/accounts).
4. Enable Discord activity sharing, turn on **Publish Rich Presence**, and play music that scrobbles to Last.fm. Use **Diagnostics** to check the result.

> [!IMPORTANT]
> From December 1, 2026, the API key owner needs active Last.fm Pro for new keys and recent-track reads. This plugin reads `user.getRecentTracks`, which is not part of the free scrobbling exception. See [Last.fm's official announcement](https://support.last.fm/t/api-update-pro-will-not-be-required-to-use-scrobbling-methods/121188).

## Configuration

| Setting | Default |
| --- | --- |
| Discord application ID (optional) | Built-in default if blank; reload required after editing |
| Publish Rich Presence | Off |
| Share profile / Show track button | Off |
| Clickable links | On |
| Hide with other music / Hide with other activity | On / Off |
| Name format / Status display | Song - artist / Heading |
| Listening status / Album cover / Application icon / Elapsed timer | On |
| Refresh interval | 16 seconds in stable v0.4.3; 30 seconds in v0.4.4 preview (15 / 30 / 45 / 60 / 90 / 120 available) |

Custom headings accept `{title}`, `{artist}` and `{album}`. With optional buttons off, a non-personal Last.fm homepage link preserves attribution. Detailed behavior and privacy limitations are in [SECURITY.md](SECURITY.md).

### Custom Discord application (optional)

Select **Edit** beside **Discord application ID**, enter your public Application ID from the [Discord Developer Portal](https://discord.com/developers/applications), or leave it blank to restore the default. Clear and verify the old activity, reload the plugin, then resume publishing. Editing pauses publication; the application is bound for each plugin load. No token, public verification key or client secret is needed. Optional assets are `music-large` and `music-small`. Use only applications and artwork you are authorized to use.

## Compatibility

| Platform | Status |
| --- | --- |
| Windows | v0.4.3 confirmed working; v0.3.9 tested on Windows 11 26H2 |
| macOS | v0.4.3 confirmed working; v0.3.9 tested on macOS 27.3 beta |
| Other supported Windows/macOS builds | Expected, not individually verified |
| Linux | Desktop code present; not live-tested |
| iOS / Android | Unsupported; no automatic polling |

The maintainer reported v0.4.3 working on both desktop platforms on December 2, 2026. Exact OS and Sunbird/Phoenix builds for this revision, custom application switching, and named icon assets were not separately confirmed. Compatibility depends on the host providing the required APIs.

## Troubleshooting

Open **Diagnostics**. If activity is missing, check API key access, now-playing status in Last.fm, Discord activity sharing, Invisible status, pause state and activity conflicts. Missing album artwork falls back to available application assets or text; public-profile scraping was removed in v0.4.0. If an operation stays pending, reconnect or reload Phoenix; clearing is best effort. For rollback instructions and pinned versions see [RELEASES.md](RELEASES.md).

## Security and privacy

- Uses `http`, `discord` and broad `hooks` permissions. Authenticated requests use your signed-in Discord session; the plugin does not directly read your Discord token.
- Publishing is opt-in and checks account identity and global activity sharing. Per-server privacy is not independently verified; clearing may fail if native operations stall.
- Credentials are masked but the reviewed Sunbird host stores settings without application-level encryption. The Last.fm key is sent over HTTPS in the API query string.
- No plugin telemetry. Profile sharing deliberately exposes your Last.fm username. No public-profile HTML scraping.

Read [SECURITY.md](SECURITY.md) for full permissions, data flows, safeguards, runtime limitations and [private vulnerability reporting](https://github.com/adriantechguy/sunbird-lastfm/security/advisories). Never include credentials or unredacted logs in reports.

## Third-party services

Listening data is provided by [Last.fm](https://www.last.fm/), subject to its [API terms](https://www.last.fm/api/tos) and brand requirements. Use your own key and authorized artwork. Non-commercial use unless separately authorized; full current terms and brand compliance have not been independently established. Default application ID: `1577714413283049472` (maintainer-owned). Users may supply their own public application ID. Optional `music-large` / `music-small` assets are documented in [SECURITY.md](SECURITY.md#maintainer-application-assets). The software license does not grant rights to third-party brands, artwork or services.

## Development

**v0.4.4 preview (development branch):** stricter response validation, access-error backoff, conservative privacy checks, catalogue attribution and album artwork off by default for new installs. The stable installation link above remains v0.4.3. Preview changes require live verification before promotion. The follow-up review adds regressions for stale privacy state, unresolved owner lookup during unload, and encoded API-key reflection. The default refresh interval is 30 seconds, with 15 / 30 / 45 / 60 / 90 / 120 seconds available. Existing supported selections are retained; the former 16-second setting and other unsupported values use the 30-second fallback. Clearing can bypass the previous publication cooldown once, and HTTP 429 establishes a minimum cooldown before reading the response body. The preview also rejects stale cached or in-flight activity after silent settings changes, avoids network polling if its presence hook cannot register, and validates profile/artwork opt-ins and display enums. The 67 groups (including a 24-hour simulated session at 30 seconds) passed in an adapted V8 harness; native Node.js and GitHub Actions results are not yet confirmed.

GitHub Actions runs the syntax check and mocked suite on Linux, macOS and Windows with Node.js 22 and 24. See [manual test checklist](TESTING.md) for real-client verification.

Node.js 22+; no npm dependencies.

```sh
node --check lastfm-rich-presence.js
node tests/lastfm.test.cjs
```

49 mocked test groups passed. Mocks are not proof of live behavior or security.

## License and credits

Licensed under [GPL-3.0-or-later](LICENSE), without warranty. Adapted from [Vencord's MusicRichPresence](https://github.com/Vendicated/Vencord/blob/5ef41e5ad6b2a43dd0e29f5a7bc9e2e6cf83bde2/src/plugins/musicRichPresence/index.tsx), Copyright (c) 2022 Sofia Lima. Upstream-declared authors: Rini, Ven, angelcube, RuiNtD, blahajZip and archeruwu; thanks to Vendicated, the other Vencord contributors and the Sunbird maintainers. Upstream copyright and modification notices are retained in source.

Unofficial project; not affiliated with, endorsed by or sponsored by Discord, Sunbird, Last.fm, Vencord or Equicord. All trademarks belong to their respective owners.
