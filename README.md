# Last.fm Rich Presence for Sunbird

Display your currently playing Last.fm track on Discord through [Sunbird](https://sunbird.tools/) / Discord Phoenix.

**Preview build:** 0.4.0 · **Recommended tested version:** 0.3.9 · **Status:** Experimental desktop plugin · **Dependencies:** None · **License:** [GPL-3.0-or-later](LICENSE)

> [!WARNING]
> **Vibe-coded project.** This unofficial plugin was primarily developed using ChatGPT with iterative testing and feedback. v0.3.9 was reported working on Windows 11 26H2 and macOS 27.3 beta; v0.4.0 has 38 mocked test groups but has not been tested live. No independent professional security audit has been performed. Use at your own risk.

[Installation](#installation) · [Configuration](#configuration) · [Troubleshooting](#troubleshooting) · [Security](#security-and-privacy) · [Changelog](CHANGELOG.md)

> [!WARNING]
> **Modified client.** This plugin requires the Sunbird-patched Discord Phoenix runtime, not the official Discord client. Using unauthorized modifications may violate [Discord's Terms of Service](https://discord.com/terms) and result in account enforcement. This repository contains the plugin, not the patcher.

## Features

- Automatically publishes, updates and clears Last.fm Rich Presence on desktop.
- Displays track, artist, API-provided album artwork, optional application icon and an optional elapsed timer.
- Supports clickable metadata, optional profile and track buttons, and custom activity headings.
- Includes automatic account binding, activity-sharing checks, masked credentials, bounded request waits and retry limits.
- No manual Discord user ID, application ID or token required.

## Installation

### Install the preview from a verified, pinned URL

1. Open Sunbird's plugin manager and select **Install Plugin from URL**.
2. Paste this URL and select **Install Plugin**.

```text
https://raw.githubusercontent.com/adriantechguy/sunbird-lastfm/d6773be0f008f2910d8804c08db5c8d6be96e3a9/lastfm-rich-presence.js
```

[Raw JavaScript](https://raw.githubusercontent.com/adriantechguy/sunbird-lastfm/d6773be0f008f2910d8804c08db5c8d6be96e3a9/lastfm-rich-presence.js) · [Review pinned source](https://github.com/adriantechguy/sunbird-lastfm/blob/d6773be0f008f2910d8804c08db5c8d6be96e3a9/lastfm-rich-presence.js)

This preview URL is pinned to a specific Git commit, not a mutable branch or tag. Future pushes to `main` do not change the script at this URL. Review the source before installing. The SHA-256 checksum and historical rollback URL are listed in [RELEASES.md](RELEASES.md). Never append GitHub credentials or access tokens to installation URLs.

Expected SHA-256 (v0.4.0 preview):

```text
61ec791b8e98885cdd0650fd503214267f61e7fd5c50479d5d31094cb406b4fe
```

For the strongest verification, download the pinned file, calculate its SHA-256, compare it with the checksum, then import the verified local file. Sunbird's URL installer does not independently enforce this checksum. See [verification instructions](RELEASES.md#verify-before-installing).

### Manual installation

Download [lastfm-rich-presence.js](https://raw.githubusercontent.com/adriantechguy/sunbird-lastfm/d6773be0f008f2910d8804c08db5c8d6be96e3a9/lastfm-rich-presence.js) and import the file through Sunbird's plugin manager.

### Last.fm API access (December 2026)

> [!IMPORTANT]
> Starting December 1, 2026, Last.fm requires Pro for creating new API keys and for methods outside its scrobbling exception. This plugin reads `user.getRecentTracks`; that method is not exempt. A key with active Pro-backed API access is required, even if ordinary scrobbling continues to work. See [Last.fm's updated announcement](https://www.reddit.com/r/lastfm/comments/1y5yhq8/api_update_pro_will_not_be_required_to_use/). Existing keys need not be recreated if they retain the necessary access.

### Create an API key

1. Sign in to [Last.fm](https://www.last.fm/) and ensure the account issuing the key has the required Pro subscription.
2. Select **Create API key** in the plugin settings or open [Create API key](https://www.last.fm/api/account/create).
3. Use an application name such as `Sunbird Last.fm Rich Presence` and a short description, such as `Display my current listening activity on Discord`. Complete any fields Last.fm requires; optional fields can be left blank.
4. Copy only the API key into the plugin's masked **Last.fm API key** field. Enter the Last.fm username whose listening activity you want to display.

Never enter the shared secret or password into the plugin. You can review existing keys at [Your API accounts](https://www.last.fm/api/accounts). The plugin does not supply a shared or bundled API key.

### Upgrading from v0.3.9

Pause and clear the old activity, verify it disappears from another account, then uninstall v0.3.9 before installing v0.4.0. The application ID changed; do not leave both versions active. Retain your own Last.fm credentials securely and re-enter them if required by the host.

### First-time setup

1. Enable the plugin.
2. Set your Last.fm username and API key using the **Edit** buttons. Use the API key creation instructions above if needed.
3. Enable Discord activity sharing and turn on **Publish Rich Presence** in the plugin.
4. Play music that scrobbles to Last.fm, then open **Diagnostics** to check authorization and publishing.

Do not enter your Last.fm password or shared secret. Publishing is disabled by default.

### Rollback

If the new application does not work in your Phoenix build, clear and uninstall the preview and reinstall the pinned [v0.3.9 snapshot](https://raw.githubusercontent.com/adriantechguy/sunbird-lastfm/60df2f01589f470135ffa030a430afb2a3e4d61c/lastfm-rich-presence.js). See [RELEASES.md](RELEASES.md).

## Configuration

| Setting | Description | Default |
| --- | --- | --- |
| Create API key | Opens Last.fm's official API account creation page, with clipboard/manual fallback. | Action |
| Publish Rich Presence | Enables automatic desktop publishing. | Off |
| Share Last.fm profile / Show track button | Adds optional links to your activity. | Off |
| Clickable links | Links track, artist and album metadata where available. | On |
| Hide with other music | Avoids publishing alongside another listening activity. | On |
| Hide with other activity | Avoids publishing alongside non-custom activities. | Off |
| Name format / Custom status name | Chooses the activity heading or a custom template. | Song - artist |
| Status display type | Chooses the heading, artist or track in supported member-list displays. | Heading |
| Use listening status | Shows Listening rather than Playing. | On |
| Show album cover / Show application icon | Controls API artwork and optional maintainer-owned application assets. | On |
| Show elapsed timer | Displays an approximate timer starting when the track is detected. | On |
| Refresh interval | Polls Last.fm every 16, 30 or 60 seconds, subject to backoff. | 16 seconds |

Custom headings support `{title}`, `{artist}` and `{album}`. Select **Custom** under **Name format** to use the template.

## Compatibility

| Platform | v0.3.9 | v0.4.0 preview |
| --- | --- | --- |
| Windows 11 26H2 | Maintainer-confirmed | Not live-tested |
| macOS 27.3 beta | Maintainer-confirmed | Not live-tested |
| Other Phoenix-supported Windows/macOS | Expected, not individually tested | Expected, not individually tested |
| Linux | Desktop publishing path present; not live-tested | Not live-tested |
| iOS / Android | Unsupported | Unsupported; no automatic network polling |

The maintainer reported v0.3.9 working on December 2, 2026. Exact Sunbird/Phoenix build numbers for those two tests have not been supplied. Compatibility depends on the host exposing the required APIs and native publishing functionality. See the [Sunbird project](https://github.com/sunbird-tools/sunbird).

## Troubleshooting

Open **Diagnostics** in the plugin settings to identify the stage that is failing.

| Symptom | What to check |
| --- | --- |
| Invalid or missing credentials | Re-enter the Last.fm username and API key. |
| Last.fm request failed | Check that the API key has active Pro-backed access to recent tracks, the key is valid, and Last.fm is reachable. Ordinary scrobbling working does not prove read API access. |
| Nothing currently playing | Confirm Last.fm shows the track as now playing, not merely in recent history. |
| Privacy blocked / account unavailable | Verify Discord activity sharing and account sign-in. The plugin will not bypass an unavailable privacy check. |
| Account changed | Clear the old activity if possible, then reload the plugin for the new account. |
| Paused | Select **Resume publishing** and confirm publishing is enabled. |
| No outgoing frame | Verify desktop compatibility and try reloading the plugin. |
| No album cover | Some Last.fm API responses contain missing or placeholder artwork. v0.4.0 intentionally does not scrape the public profile. If a valid cover cannot be resolved, the application icon or text-only presence is used. |
| Status hidden | Check Invisible status and the two activity-conflict settings. |
| Buttons not visible | View the profile from another account; buttons may not appear on your own profile. |

The polling interval is not a guaranteed publication interval: native publishing is throttled and requests may be backed off. Allow time for playback changes to propagate. Diagnostics shows how long each outstanding operation has been pending. If an operation never settles, clear using normal Discord controls where possible and reconnect or reload Phoenix. A frame observed by the plugin is not proof of server-side delivery.

### Disable or uninstall

Select **Pause and clear presence**, verify that the activity disappears (preferably from another account), then disable or remove the plugin. Use **Resume publishing** if you only paused it temporarily.

## Security and privacy

## Status and supported versions

This unofficial plugin is experimental, AI-assisted and has not received an independent professional security audit. It runs in a modified Discord client with the `http`, `discord` and `hooks` permissions. Review the source and the installation URL before granting permissions.

v0.3.9 is the recommended, maintainer-tested version on the main branch. v0.4.0 is a development preview with a new application ID and 38 passing mocked test groups; it still needs live verification. Please include the exact plugin version and Sunbird/Phoenix build when reporting an issue.

### Permissions

| Permission | Purpose |
| --- | --- |
| HTTP | Retrieve Last.fm playback data and Discord application asset metadata. |
| Discord | Check the signed-in account and activity-sharing preference, resolve artwork through Discord's external-asset endpoint, and request native presence updates. |
| Hooks | Add the plugin's activity to outgoing presence frames. This grants broad access in Sunbird. |

The plugin does not directly read or request your Discord token, password or Last.fm shared secret. It **does make authenticated requests and invoke native presence commands as your signed-in Discord account**, using Phoenix's existing session. It does not download or execute additional code. Granting Discord and Hooks permissions is a significant trust decision.

### Data handling

- The configured Last.fm username and API key are sent to Last.fm over HTTPS. Its API requires the key in the query string.
- v0.4.0 no longer fetches or parses public profile HTML. API-provided album artwork must match a strict HTTPS CDN host and path allowlist. Validated URLs may be sent to Discord's external-asset endpoint, and its returned asset path is revalidated.
- The Discord account and activity settings checks use the signed-in session and include the undocumented legacy settings endpoint. These APIs can change or stop working.
- Published activity contains track, artist and optional album information, links and an approximate elapsed time. Enabling profile sharing intentionally exposes your Last.fm username to viewers.
- Credentials are masked in settings. Sunbird's [settings persistence implementation](https://github.com/sunbird-tools/sunbird/blob/main/crates/runtime/src/js/mod.rs) serializes settings to a local JSON choices file without application-level encryption. Its [console implementation](https://github.com/sunbird-tools/sunbird/blob/main/crates/runtime/src/console.rs) redacts secret values and URL-encoded forms, but complete native logging redaction is not guaranteed. Protect local configuration and never publish it.
- There is no plugin telemetry or maintainer-controlled collection endpoint. Requests are limited by the plugin to Last.fm and Discord. The setup button opens only the official Last.fm API creation page on explicit user action and includes no credentials.
- Artwork references and asset metadata are cached in memory for up to one hour on success, and one minute on failure, with a bounded cache. No artwork files are stored by the plugin.

### Safeguards and limitations

- Publishing is opt-in and fails closed when the cached account identity or global activity-sharing authorization is unavailable. Per-server activity privacy is not independently verified.
- Account verification and gateway transmission cannot be atomic. Cached local account checks occur about every 5 seconds, REST identity about every 120 seconds, and activity-sharing checks about every 30 seconds, subject to latency, backoff and invalidation.
- Privacy and identity failures block new activity. Previously published presence may remain if the native command or account lookup is unavailable. A clear is never intentionally issued for an unknown account.
- Request deadlines bound JavaScript waiting but cannot cancel outstanding native operations. A stalled operation is not duplicated. If it later settles, retries can resume.
- Response-size limits apply after retrieval by the host, not to native network download size or memory usage. Sunbird's current HTTP API does not expose a redirect-control option; the plugin cannot guarantee that the host or Discord's asset proxy refuses redirects.
- Text is bounded to 128 UTF-16 units without splitting a surrogate pair; generated links use fixed HTTPS destinations and have length limits. The new tests check reflected API keys in selected responses and output paths. Host logging and all conceivable encodings are not covered by these tests.
- Clearing on unload is best effort. Select **Pause and clear presence** and verify clearing before uninstalling or upgrading. Only run one version at a time; v0.4.0 has a different application ID.
- Tests use a simulated runtime, not real authenticated accounts. Neither the plugin nor the underlying modified client has received an independent security audit.

### Reporting a vulnerability

Use the repository's [Security Advisories page](https://github.com/adriantechguy/sunbird-lastfm/security/advisories) and select **Report a vulnerability** if private reporting is enabled. If the option is absent, request a private contact method from the maintainer without posting vulnerability details publicly. Private reporting has not been independently verified as enabled.

Include the plugin version, OS version, Sunbird/Phoenix build, reproduction steps and expected versus actual behavior. Never include actual Last.fm API keys, Discord tokens, private account IDs, private configuration or unredacted diagnostics or screenshots.

If a credential was exposed, revoke or replace it using the service's account settings; for a potentially exposed Discord token, secure your account and sign out of other sessions. Review Last.fm's current requirements before creating a replacement API key.

Reports are handled on a best-effort basis. No response deadline or bounty is promised.

### Scope

In scope: unexpected credential disclosure by the plugin; publication despite failed account/privacy checks or pause; unsafe handling of track metadata and links; bypass of artwork validation; and plugin-specific supply-chain or parsing flaws.

Out of scope: defects in the underlying services or host, account enforcement for using modified clients, and already-compromised machines. Report upstream defects to their respective maintainers.

### Supply-chain precautions

Use the commit-pinned installation URL and verify the published SHA-256 before importing a local file. Neither a mutable branch nor an ordinary movable tag is an immutable reference. Do not append credentials to an installation URL. The URL installer does not enforce our published checksum. See [RELEASES.md](RELEASES.md).

See also the standalone [security policy](SECURITY.md).

## Third-party services and artwork

- **Last.fm:** Use is subject to the [API Terms of Service](https://www.last.fm/api/tos) and applicable service terms. Supply your own API key with the required access. The plugin uses the official read API rather than scraping profile HTML. Complete current API and artwork terms could not be independently reviewed; this is not a certification of compliance.
- **Discord:** v0.4.0 uses maintainer-owned application ID `1577714413283049472` instead of the upstream MusicRichPresence application. The Discord application public verification key is not required or included. No bot token, OAuth client secret or server installation is needed by the plugin's design.
- **Artwork:** The optional named assets are `music-large` and `music-small` in the new application's Rich Presence art assets. Upload only original or authorized images. If assets are missing, the plugin can still use API-provided album artwork or text-only presence. The new application's real asset endpoint and Rich Presence behavior have not yet been tested.
- **Sunbird/Phoenix:** Provided by their own maintainers under their own terms. The plugin's GPL license does not license the host.

### Maintainer application setup

Open the [Discord Developer Portal](https://discord.com/developers/applications), select the new application, and upload optional original or appropriately licensed images under Rich Presence / Art Assets with the exact names `music-large` and `music-small`. Do not reuse copyrighted branding or artwork without the necessary permission. The plugin does not upload files or create an application automatically.


## Development and testing

Node.js 22 or newer is recommended. No npm packages are required.

```sh
node --check lastfm-rich-presence.js
node tests/lastfm.test.cjs
```

The preview test suite passes 38 local test groups using synthetic identities and credentials in a mocked Phoenix runtime. It does not authenticate to Discord or Last.fm. Passing tests do not establish live compatibility or guarantee security.

See [CHANGELOG.md](CHANGELOG.md) for version history.

## License

The project is licensed under **GPL-3.0-or-later**; see [LICENSE](LICENSE). Applicable upstream copyright, SPDX and dated modification notices are retained in the source. The software license does not grant rights to third-party brands, services or artwork. It is distributed without warranty.

## Credits

This plugin is a modified adaptation of [Vencord's MusicRichPresence](https://github.com/Vendicated/Vencord/tree/main/src/plugins/musicRichPresence) used as its primary implementation reference under GPL-3.0-or-later. Its activity formatting, settings design, artwork handling and Rich Presence metadata were heavily informed by that project and adapted for Sunbird's Phoenix runtime.

The upstream source carries the copyright notice **Copyright (c) 2022 Sofia Lima**. Full credit to the original MusicRichPresence authors (Rini, Ven, angelcube, RuiNtD, blahajZip and archeruwu), Vendicated and the Vencord contributors for their work. The upstream plugin is distributed under the [GNU General Public License, version 3 or later](https://github.com/Vendicated/Vencord/blob/main/LICENSE).

Thanks also to the [Sunbird maintainers](https://github.com/sunbird-tools/sunbird) for the plugin runtime. This is an unofficial adaptation, not an official Vencord port. It is not affiliated with, endorsed by or sponsored by Discord, Sunbird, Last.fm, Vencord or Equicord. Last.fm and Discord are trademarks of their respective owners.
