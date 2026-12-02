# Last.fm Rich Presence for Sunbird

A JavaScript plugin for [Sunbird](https://sunbird.tools/) and Discord Phoenix. Inspired by [Vencord's MusicRichPresence](https://github.com/Vendicated/Vencord/tree/main/src/plugins/musicRichPresence).

## Disclaimer — Vibe-coded project

This unofficial plugin was primarily vibe-coded using ChatGPT, with iterative testing and feedback from the maintainer. Earlier desktop revisions have been tested in Phoenix, and v0.3.7 has automated mock-runtime regression tests. It has not been independently security-audited. Bugs, vulnerabilities and compatibility issues may exist. Use at your own risk.

This project is not affiliated with Discord, Sunbird, Last.fm, Vencord or Equicord.

## Features

- Automatic Last.fm polling, presence updates and clearing when playback ends.
- Album artwork, Last.fm logo, optional profile and track buttons, and approximate elapsed time.
- Configurable activity display and refresh interval.
- Masked credentials, automatic account binding, activity-sharing checks, bounded request waits and retry limits.

## Installation

### Install from URL

In Sunbird, choose **Install Plugin from URL**, paste the following HTTPS URL, and click **Install Plugin**:

```text
https://raw.githubusercontent.com/adriantechguy/sunbird-lastfm/main/lastfm-rich-presence.js
```

This URL requires the repository to be public. While it is private, download the JavaScript through your authenticated GitHub session and import it locally instead. Do not put GitHub access tokens into installation URLs. The `main` URL follows the latest source on that branch; review changes before installing.

### Manual installation

1. Import `lastfm-rich-presence.js` into Sunbird's plugin manager.
2. Enable the plugin and enter your own Last.fm username and API key (not your password or shared secret).
3. Enable Publish Rich Presence and make sure Discord activity sharing is enabled.
4. Use Diagnostics to check account authorization and publishing status.

The plugin uses a fixed public application ID and does not require a Discord token or a manually entered user ID. Buttons are normally only visible to other users. Before uninstalling, use Pause and clear presence and confirm that the activity is gone.

## Compatibility

The desktop publishing approach was verified on Windows in earlier revisions. v0.3.7 has mocked regression coverage but still needs live verification. macOS and Linux are untested. Mobile publishing is not supported. Modified Discord clients may carry account enforcement risk.

## Tests

Requires Node.js 22 or newer. No external dependencies.

```sh
node --check lastfm-rich-presence.js
node tests/lastfm.test.cjs
```

Tests use a simulated Phoenix runtime and synthetic credentials. They do not authenticate to Discord or Last.fm.

See [SECURITY.md](SECURITY.md) for permissions, data handling and known limitations.
