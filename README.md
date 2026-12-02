# Last.fm Rich Presence for Sunbird

Show your currently playing Last.fm track on Discord using [Sunbird](https://sunbird.tools/) / Discord Phoenix.

**Current recommended version: v0.3.9 · Windows and macOS tested** · [GPL-3.0-or-later](LICENSE) · No external dependencies

> [!WARNING]
> **Vibe-coded and unaudited.** This unofficial plugin was primarily developed using ChatGPT with iterative testing and feedback. It has mocked regression coverage, not an independent professional security audit. Use at your own risk.
>
> **Modified client.** Requires Sunbird-patched desktop Phoenix, not the official Discord client. Unauthorized client modifications may violate [Discord's Terms of Service](https://discord.com/terms) and lead to account enforcement.

[Install](#installation) · [Setup](#setup) · [Compatibility](#compatibility) · [Security](SECURITY.md) · [Versions and checksums](RELEASES.md) · [Changelog](CHANGELOG.md)

## Features

- Automatically publishes, updates and clears listening activity.
- Track, artist, album artwork, optional application icon and approximate elapsed timer.
- Custom activity headings, clickable metadata and optional profile/track buttons.
- Opt-in publishing, automatic account binding, privacy checks and retry limits.
- Create API key shortcut.

## Installation

Use the desktop Sunbird build ([installation instructions](https://github.com/sunbird-tools/sunbird/blob/b90101e0b25fc8cfc006fff6f94f1b57c03dcd0c/README.md)); mobile Rich Presence is unsupported.

1. Open Sunbird's plugin manager and select **Install Plugin from URL**.
2. Paste the commit-pinned recommended URL:

```text
https://raw.githubusercontent.com/adriantechguy/sunbird-lastfm/60df2f01589f470135ffa030a430afb2a3e4d61c/lastfm-rich-presence.js
```

[Review the pinned source](https://github.com/adriantechguy/sunbird-lastfm/blob/60df2f01589f470135ffa030a430afb2a3e4d61c/lastfm-rich-presence.js) · [Download and verify SHA-256](RELEASES.md#verify-before-installing)

You can also import the verified local JavaScript file. A commit pin prevents later branch updates from changing the selected file; the installer does not enforce the published checksum. See [RELEASES.md](RELEASES.md) for checksums, integrity limitations and rollback versions. Never add credentials to an installation URL.

**Updating or removing:** Select **Pause and clear presence**, confirm the old activity is gone, and uninstall the old version before installing another. Do not run multiple versions together.

The latest development build, v0.4.3, adds an optional editable application ID and GitHub shortcut. See [the version history](RELEASES.md) for preview downloads and checksums. They are separate from the recommended v0.3.9 installation.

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
| Publish Rich Presence | Off |
| Share profile / Show track button | Off |
| Clickable links | On |
| Hide with other music / Hide with other activity | On / Off |
| Name format / Status display | Song - artist / Heading |
| Listening status / Album cover / Last.fm logo / Elapsed timer | On |
| Public profile artwork fallback | On |
| Refresh interval | 16 seconds (16 / 30 / 60 available) |

Custom headings accept `{title}`, `{artist}` and `{album}`. Detailed behavior and privacy limitations are in [SECURITY.md](SECURITY.md).

## Compatibility

| Platform | Status |
| --- | --- |
| Windows 11 26H2 | v0.3.9 confirmed working |
| macOS 27.3 beta | v0.3.9 confirmed working |
| Other supported Windows/macOS builds | Expected, not individually verified |
| Linux | Desktop code present; not live-tested |
| iOS / Android | Unsupported; no automatic polling |

Exact Sunbird/Phoenix build numbers for the reported OS tests are not recorded. Compatibility depends on the host providing the required APIs.

## Troubleshooting

Open **Diagnostics**. If activity is missing, check API key access, now-playing status in Last.fm, Discord activity sharing, Invisible status, pause state and activity conflicts. Some artwork is unavailable; try **Refresh / clear artwork cache** or the public-profile fallback (see the security policy and service terms). If an operation stays pending, reconnect or reload Phoenix; clearing is best effort. For rollback instructions and pinned versions see [RELEASES.md](RELEASES.md).

## Security and privacy

- Uses `http`, `discord` and broad `hooks` permissions. Authenticated requests use your signed-in Discord session; the plugin does not directly read your Discord token.
- Publishing is opt-in and checks account identity and global activity sharing. Per-server privacy is not independently verified; clearing may fail if native operations stall.
- Credentials are masked but the reviewed Sunbird host stores settings without application-level encryption. The Last.fm key is sent over HTTPS in the API query string.
- No plugin telemetry. Profile sharing deliberately exposes your Last.fm username. The optional profile artwork fallback retrieves public HTML when API artwork is missing.

Read [SECURITY.md](SECURITY.md) for full permissions, data flows, safeguards, runtime limitations and [private vulnerability reporting](https://github.com/adriantechguy/sunbird-lastfm/security/advisories). Never include credentials or unredacted logs in reports.

## Third-party services

Listening data is provided by [Last.fm](https://www.last.fm/), subject to its [API terms](https://www.last.fm/api/tos) and brand requirements. Use your own key and authorized artwork. Non-commercial use unless separately authorized; full current terms and brand compliance have not been independently established. This version uses the upstream MusicRichPresence application ID and assets; see [SECURITY.md](SECURITY.md) for limitations. The software license does not grant rights to third-party brands, artwork or services.

## Development

Node.js 22+; no npm dependencies.

```sh
node --check lastfm-rich-presence.js
node tests/lastfm.test.cjs
```

33 mocked test groups passed. Mocks are not proof of live behavior or security.

## License and credits

Licensed under [GPL-3.0-or-later](LICENSE), without warranty. Adapted from [Vencord's MusicRichPresence](https://github.com/Vendicated/Vencord/blob/5ef41e5ad6b2a43dd0e29f5a7bc9e2e6cf83bde2/src/plugins/musicRichPresence/index.tsx), Copyright (c) 2022 Sofia Lima. Upstream-declared authors: Rini, Ven, angelcube, RuiNtD, blahajZip and archeruwu; thanks to Vendicated, the other Vencord contributors and the Sunbird maintainers. Upstream copyright and modification notices are retained in source.

Unofficial project; not affiliated with, endorsed by or sponsored by Discord, Sunbird, Last.fm, Vencord or Equicord. All trademarks belong to their respective owners.
