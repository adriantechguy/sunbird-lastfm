# Last.fm Rich Presence for Sunbird

Display your currently playing Last.fm track on Discord through [Sunbird](https://sunbird.tools/) / Discord Phoenix.

**Current version:** 0.3.7 · **Status:** Experimental desktop plugin · **Dependencies:** None

> [!WARNING]
> **Vibe-coded project.** This unofficial plugin was primarily developed using ChatGPT, with iterative testing and feedback from the maintainer. Earlier desktop revisions were tested in Phoenix; v0.3.7 has mocked regression coverage but still needs live verification. No independent professional security audit has been performed. Bugs, security vulnerabilities and compatibility issues may exist. Use at your own risk. Modified Discord clients may also carry account enforcement risk.

[Installation](#installation) · [Configuration](#configuration) · [Troubleshooting](#troubleshooting) · [Security](#security-and-privacy) · [Changelog](CHANGELOG.md)

## Features

- Automatically publishes, updates and clears Last.fm Rich Presence on desktop.
- Displays track, artist, album artwork, Last.fm logo and an optional elapsed timer.
- Supports clickable metadata, optional profile and track buttons, and custom activity headings.
- Includes automatic account binding, activity-sharing checks, masked credentials, bounded request waits and retry limits.
- No manual Discord user ID, application ID or token required.

## Installation

### Install from URL (recommended)

1. Open Sunbird's plugin manager and select **Install Plugin from URL**.
2. Paste this URL and select **Install Plugin**.

```text
https://raw.githubusercontent.com/adriantechguy/sunbird-lastfm/main/lastfm-rich-presence.js
```

[Raw JavaScript](https://raw.githubusercontent.com/adriantechguy/sunbird-lastfm/main/lastfm-rich-presence.js) · [Review source](lastfm-rich-presence.js)

The public URL follows the latest commit on `main`. Review the source before installing; it is not pinned to a specific version. Never append GitHub credentials or access tokens to the URL.

### Manual installation

Download [lastfm-rich-presence.js](https://raw.githubusercontent.com/adriantechguy/sunbird-lastfm/main/lastfm-rich-presence.js) and import the file through Sunbird's plugin manager.

### First-time setup

1. Enable the plugin.
2. Set your Last.fm username and API key using the **Edit** buttons. Obtain an API key from the [Last.fm API](https://www.last.fm/api/) if needed.
3. Enable Discord activity sharing and turn on **Publish Rich Presence** in the plugin.
4. Play music that scrobbles to Last.fm, then open **Diagnostics** to check authorization and publishing.

Do not enter your Last.fm password or shared secret. Publishing is disabled by default.

## Configuration

| Setting | Description | Default |
| --- | --- | --- |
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
| Windows | Earlier desktop revisions tested in Phoenix; v0.3.7 needs live verification. |
| macOS / Linux | Desktop publishing path present; not live-tested. |
| iOS / Android | Rich Presence publishing is not supported. |

## Troubleshooting

Open **Diagnostics** in the plugin settings to identify the stage that is failing.

| Symptom | What to check |
| --- | --- |
| Invalid or missing credentials | Re-enter the Last.fm username and API key. |
| Nothing currently playing | Confirm Last.fm shows the track as now playing, not merely in recent history. |
| Privacy blocked / account unavailable | Verify Discord activity sharing and account sign-in. The plugin will not bypass an unavailable privacy check. |
| Account changed | Clear the old activity if possible, then reload the plugin for the new account. |
| Paused | Select **Resume publishing** and confirm publishing is enabled. |
| No outgoing frame | Verify desktop compatibility and try reloading the plugin. |
| No album cover | Enable the public profile artwork fallback and use **Refresh / clear artwork cache**. Some tracks have no usable artwork. |
| Status hidden | Check Invisible status and the two activity-conflict settings. |
| Buttons not visible | View the profile from another account; buttons may not appear on your own profile. |

The polling interval is not a guaranteed publication interval: native publishing is throttled and requests may be backed off. Allow time for playback changes to propagate.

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

The plugin does not request your Discord token, password or Last.fm shared secret. It does not download or execute additional code.

### Data handling

- Your configured Last.fm username and API key are sent to the Last.fm API over HTTPS; the key is included in the API query string.
- When enabled, the artwork fallback retrieves your public Last.fm profile. Validated artwork URLs may be sent to Discord's external asset proxy.
- Discord account and settings checks use the existing signed-in session. Account binding is automatic for the current plugin load.
- Published activity includes track and artist information, optional album artwork and an approximate elapsed time. The optional profile link deliberately exposes your Last.fm username to viewers.
- Credential fields are masked in the settings UI. Encryption at rest depends on the host; masking alone is not encryption.

### Safeguards and limitations

- Publishing is opt-in. The plugin checks account consistency, global activity sharing and outgoing presence status. Unknown or failed authorization blocks new activity injection.
- Account and privacy checks are cached and cannot be atomic with gateway transmission. Per-server activity privacy is not independently verified.
- The legacy Discord settings endpoint may become unavailable. In that case, publishing fails closed. Clearing a previously published activity may still fail if account verification or native publishing is unavailable.
- Request deadlines bound JavaScript waiting; they cannot cancel an outstanding native request. Retries and caching limit repeated work.
- Clearing on unload is best effort. Use **Pause and clear presence** and verify that the activity disappears before unloading or uninstalling.
- Automated tests use a simulated runtime, not real authenticated accounts. Neither the plugin nor the underlying modified client has been independently security-audited as part of this project.

### Reporting a vulnerability

Report suspected vulnerabilities privately to the maintainer where possible. Do not post real API keys, tokens, account identifiers, private configuration, unredacted screenshots or debug logs. Rotate exposed credentials. If sharing diagnostics, remove personal information and any listening details you wish to keep private.

See also the standalone [security policy](SECURITY.md).

## Development and testing

Node.js 22 or newer is recommended. No npm packages are required.

```sh
node --check lastfm-rich-presence.js
node tests/lastfm.test.cjs
```

The test suite uses synthetic identities and credentials in a mocked Phoenix runtime. It does not authenticate to Discord or Last.fm. Passing tests do not establish live compatibility or guarantee security.

See [CHANGELOG.md](CHANGELOG.md) for version history. A software license has not yet been selected.

## Credits

This plugin was developed using [Vencord's MusicRichPresence](https://github.com/Vendicated/Vencord/tree/main/src/plugins/musicRichPresence) as its primary implementation reference. Its activity formatting, settings design, artwork handling and Rich Presence metadata were heavily informed by that project and adapted for Sunbird's Phoenix runtime.

Full credit to the original MusicRichPresence authors (Rini, Ven, angelcube, RuiNtD, blahajZip and archeruwu), Vendicated and the Vencord contributors for their work. The upstream plugin is distributed under the [GNU General Public License, version 3 or later](https://github.com/Vendicated/Vencord/blob/main/LICENSE).

This is an unofficial adaptation, not an official Vencord port. It is not affiliated with Discord, Sunbird, Last.fm, Vencord or Equicord.
