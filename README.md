# Last.fm Rich Presence for Sunbird

Display your currently playing Last.fm track on Discord through [Sunbird](https://sunbird.tools/) / Discord Phoenix.

**Current version:** 0.3.9 (Windows and macOS tested) · **Status:** Experimental desktop plugin · **Dependencies:** None · **License:** [GPL-3.0-or-later](LICENSE)

> [!WARNING]
> **Vibe-coded project.** This unofficial plugin was primarily developed using ChatGPT, with iterative testing and feedback from the maintainer. The maintainer reports v0.3.9 working on Windows 11 26H2 and macOS 27.3 beta. It also has 33 mocked regression test groups. Other operating system and Phoenix builds remain unverified. No independent professional security audit has been performed. Bugs, security vulnerabilities and compatibility issues may exist. Use at your own risk. Modified Discord clients may also carry account enforcement risk.

[Installation](#installation) · [Configuration](#configuration) · [Troubleshooting](#troubleshooting) · [Security](#security-and-privacy) · [Changelog](CHANGELOG.md)

## Features

- Automatically publishes, updates and clears Last.fm Rich Presence on desktop.
- Displays track, artist, album artwork, Last.fm logo and an optional elapsed timer.
- Supports clickable metadata, optional profile and track buttons, and custom activity headings.
- Includes automatic account binding, activity-sharing checks, masked credentials, bounded request waits and retry limits.
- No manual Discord user ID, application ID or token required.

## Installation

### Install from a verified, pinned URL

1. Open Sunbird's plugin manager and select **Install Plugin from URL**.
2. Paste this URL and select **Install Plugin**.

```text
https://raw.githubusercontent.com/adriantechguy/sunbird-lastfm/60df2f01589f470135ffa030a430afb2a3e4d61c/lastfm-rich-presence.js
```

[Raw JavaScript](https://raw.githubusercontent.com/adriantechguy/sunbird-lastfm/60df2f01589f470135ffa030a430afb2a3e4d61c/lastfm-rich-presence.js) · [Review pinned source](https://github.com/adriantechguy/sunbird-lastfm/blob/60df2f01589f470135ffa030a430afb2a3e4d61c/lastfm-rich-presence.js)

This URL is pinned to a specific Git commit, not a mutable branch or tag. Future pushes to `main` do not change the script at this URL. Review the source before installing. The SHA-256 checksum and historical rollback URL are listed in [RELEASES.md](RELEASES.md). Never append GitHub credentials or access tokens to installation URLs.

Expected SHA-256 (v0.3.9):

```text
0b7cbac522ef36c011a9ce30004aee785758933438b6f70f95b02cb1d7274379
```

For the strongest verification, download the pinned file, calculate its SHA-256, compare it with the checksum, then import the verified local file. Sunbird's URL installer does not independently enforce this checksum. See [verification instructions](RELEASES.md#verify-before-installing).

### Manual installation

Download [lastfm-rich-presence.js](https://raw.githubusercontent.com/adriantechguy/sunbird-lastfm/60df2f01589f470135ffa030a430afb2a3e4d61c/lastfm-rich-presence.js) and import the file through Sunbird's plugin manager.

### Last.fm API access (December 2026)

> [!IMPORTANT]
> Starting December 1, 2026, Last.fm requires Pro for creating new API keys and for methods outside its scrobbling exception. This plugin reads `user.getRecentTracks`; that method is not exempt. A key with active Pro-backed API access is required, even if ordinary scrobbling continues to work. See [Last.fm's updated announcement](https://www.reddit.com/r/lastfm/comments/1y5yhq8/api_update_pro_will_not_be_required_to_use/). Existing keys need not be recreated if they retain the necessary access.

### Create an API key

1. Sign in to [Last.fm](https://www.last.fm/) and ensure the account issuing the key has the required Pro subscription.
2. Select **Create API key** in the plugin settings or open [Create API key](https://www.last.fm/api/account/create).
3. Use an application name such as `Sunbird Last.fm Rich Presence` and a short description, such as `Display my current listening activity on Discord`. Complete any fields Last.fm requires; optional fields can be left blank.
4. Copy only the API key into the plugin's masked **Last.fm API key** field. Enter the Last.fm username whose listening activity you want to display.

Never enter the shared secret or password into the plugin. You can review existing keys at [Your API accounts](https://www.last.fm/api/accounts). The plugin does not supply a shared or bundled API key.

### First-time setup

1. Enable the plugin.
2. Set your Last.fm username and API key using the **Edit** buttons. Use the API key creation instructions above if needed.
3. Enable Discord activity sharing and turn on **Publish Rich Presence** in the plugin.
4. Play music that scrobbles to Last.fm, then open **Diagnostics** to check authorization and publishing.

Do not enter your Last.fm password or shared secret. Publishing is disabled by default.

### Rollback

If v0.3.9 causes problems, pause and clear the activity, then use the previous pinned v0.3.8 snapshot in [RELEASES.md](RELEASES.md).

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
| Show album cover / Show Last.fm logo | Controls artwork and logo display. | On |
| Public profile artwork fallback | Checks your public Last.fm profile when API artwork is missing. | On |
| Show elapsed timer | Displays an approximate timer starting when the track is detected. | On |
| Refresh interval | Polls Last.fm every 16, 30 or 60 seconds, subject to backoff. | 16 seconds |

Custom headings support `{title}`, `{artist}` and `{album}`. Select **Custom** under **Name format** to use the template.

## Compatibility

| Platform | Status |
| --- | --- |
| Windows | v0.3.9 confirmed by the maintainer on Windows 11 26H2. Other Phoenix-supported Windows versions are expected to work, but not individually verified. |
| macOS | v0.3.9 confirmed by the maintainer on macOS 27.3 beta. Other Phoenix-supported macOS versions are expected to work, but not individually verified. |
| Linux | Desktop publishing path present; not live-tested. |
| iOS / Android | Rich Presence publishing is unsupported; no automatic network polling on mobile. |

Compatibility depends on the installed Sunbird/Phoenix build exposing the required plugin APIs and native presence functionality, not solely on the OS version. Tested environments were reported on December 2, 2026. See the [Sunbird project](https://github.com/sunbird-tools/sunbird) for current host support.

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
| No album cover | Enable the public profile artwork fallback and use **Refresh / clear artwork cache**. Some tracks have no usable artwork. |
| Status hidden | Check Invisible status and the two activity-conflict settings. |
| Buttons not visible | View the profile from another account; buttons may not appear on your own profile. |

The polling interval is not a guaranteed publication interval: native publishing is throttled and requests may be backed off. Allow time for playback changes to propagate. Diagnostics shows how long each outstanding operation has been pending. If an operation never settles, clear using normal Discord controls where possible and reconnect or reload Phoenix. A frame observed by the plugin is not proof of server-side delivery.

### Disable or uninstall

Select **Pause and clear presence**, verify that the activity disappears (preferably from another account), then disable or remove the plugin. Use **Resume publishing** if you only paused it temporarily.

## Security and privacy

This plugin is experimental. Review the source and trust the installation URL before granting permissions.

### Permissions

| Permission | Purpose |
| --- | --- |
| HTTP | Retrieve Last.fm playback data, public profile artwork and Discord application assets. |
| Discord | Check the signed-in account and activity-sharing preference, resolve artwork and request native presence updates. |
| Hooks | Add the plugin's activity to outgoing presence frames. This permission grants broad access in Sunbird. |

The plugin does not directly read or request your Discord token, password or Last.fm shared secret. It **does make authenticated requests and invoke native presence commands as your signed-in Discord account**, through Phoenix's existing session. It does not download or execute additional code. Granting the Discord and Hooks permissions is a significant trust decision.

### Data handling

- Your configured Last.fm username and API key are sent to the Last.fm API over HTTPS; the key is included in the API query string.
- When enabled, the artwork fallback retrieves your public Last.fm profile. Validated artwork URLs may be sent to Discord's external asset proxy.
- Discord account and settings checks use the existing signed-in session. Account binding is automatic for the current plugin load.
- Published activity includes track and artist information, optional album artwork and an approximate elapsed time. The optional profile link deliberately exposes your Last.fm username to viewers.
- Credential fields are masked in the settings UI. Sunbird's current [settings persistence implementation](https://github.com/sunbird-tools/sunbird/blob/main/crates/runtime/src/js/mod.rs) serializes settings to a local JSON choices file without application-level encryption. Its [console implementation](https://github.com/sunbird-tools/sunbird/blob/main/crates/runtime/src/console.rs) redacts secret values, including their URL-encoded forms, but this does not guarantee redaction in every native logging path. Protect your local configuration and never publish it.

### Safeguards and limitations

- Publishing is opt-in. The plugin checks account consistency, global activity sharing and outgoing presence status. Unknown or failed authorization blocks new activity injection.
- Account and privacy checks are cached and cannot be atomic with gateway transmission. Per-server activity privacy is not independently verified. The native cached account is checked about every 5 seconds, REST identity about every 120 seconds, and global activity sharing about every 30 seconds, subject to latency, backoff and invalidation. Longer REST identity caching increases the interval in which a REST/native identity inconsistency might go undetected.
- The legacy Discord settings endpoint may become unavailable. In that case, publishing fails closed. Clearing a previously published activity may still fail if account verification or native publishing is unavailable.
- Request deadlines bound JavaScript waiting; they cannot cancel an outstanding native request. A stalled operation is not duplicated; if it later settles, normal retries can resume. A permanently stalled account lookup or native command may prevent clearing until the client reconnects or reloads. The plugin will not issue a clear on an unverified account. Natural outgoing presence frames are passed through without the plugin's activity when authorization is unavailable.
- Clearing on unload is best effort. Use **Pause and clear presence** and verify that the activity disappears before unloading or uninstalling.
- Automated tests use a simulated runtime, not real authenticated accounts. Neither the plugin nor the underlying modified client has been independently security-audited as part of this project.

### Third-party application assets and review scope

The plugin currently uses the public application ID and artwork assets referenced by Vencord's MusicRichPresence. The application is not controlled by this project; asset changes or removal can affect appearance and functionality. A dedicated application is not included in this update.

The source has been reviewed with ChatGPT and Claude, and the current version has mocked regression coverage. These reviews are AI-assisted source reviews, not independent professional audits or proof of live security. The runtime APIs have been reviewed. On December 2, 2026, the maintainer reported v0.3.9 working on Windows 11 26H2 and macOS 27.3 beta. These are live compatibility reports, not comprehensive integration tests or security audits. The setup shortcut opens only a fixed Last.fm HTTPS URL when pressed; no credentials are included in that URL.

### Reporting a vulnerability

Use [GitHub's Security Advisories page](https://github.com/adriantechguy/sunbird-lastfm/security/advisories) to report vulnerabilities privately if the **Report a vulnerability** option is enabled. Otherwise, request a private contact method from the maintainer without publicly disclosing vulnerability details. Do not post real API keys, tokens, account identifiers, private configuration, unredacted screenshots or debug logs. Rotate exposed credentials. If sharing diagnostics, remove personal information and any listening details you wish to keep private.

See also the standalone [security policy](SECURITY.md).

## Development and testing

Node.js 22 or newer is recommended. No npm packages are required.

```sh
node --check lastfm-rich-presence.js
node tests/lastfm.test.cjs
```

The current test suite passes 33 local test groups using synthetic identities and credentials in a mocked Phoenix runtime. It does not authenticate to Discord or Last.fm. Passing tests do not establish live compatibility or guarantee security.

See [CHANGELOG.md](CHANGELOG.md) for version history. The project is licensed under **GPL-3.0-or-later**; see [LICENSE](LICENSE). Applicable upstream copyright and license notices are retained in the source. The software license does not grant rights to third-party brands, services or artwork.

## Credits

This plugin was developed using [Vencord's MusicRichPresence](https://github.com/Vendicated/Vencord/tree/main/src/plugins/musicRichPresence) as its primary implementation reference. Its activity formatting, settings design, artwork handling and Rich Presence metadata were heavily informed by that project and adapted for Sunbird's Phoenix runtime.

The upstream source carries the copyright notice **Copyright (c) 2022 Sofia Lima**. Full credit to the original MusicRichPresence authors (Rini, Ven, angelcube, RuiNtD, blahajZip and archeruwu), Vendicated and the Vencord contributors for their work. The upstream plugin is distributed under the [GNU General Public License, version 3 or later](https://github.com/Vendicated/Vencord/blob/main/LICENSE).

This is an unofficial adaptation, not an official Vencord port. It is not affiliated with Discord, Sunbird, Last.fm, Vencord or Equicord.
