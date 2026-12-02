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

[View raw JavaScript](https://raw.githubusercontent.com/adriantechguy/sunbird-lastfm/main/lastfm-rich-presence.js) · [Review plugin source](lastfm-rich-presence.js)

The repository is public, so no GitHub authentication should be required. Do not put GitHub access tokens into installation URLs. The `main` URL follows the latest source on that branch; review changes before installing. If URL installation fails, use the manual method below.

### Manual installation

1. Import `lastfm-rich-presence.js` into Sunbird's plugin manager.
2. Enable the plugin and enter your own Last.fm username and API key (not your password or shared secret).
3. Enable Publish Rich Presence and make sure Discord activity sharing is enabled.
4. Use Diagnostics to check account authorization and publishing status.

The plugin uses a fixed public application ID and does not require a Discord token or a manually entered user ID. Buttons are normally only visible to other users. Before uninstalling, use Pause and clear presence and confirm that the activity is gone.

## Security and privacy

The plugin needs Sunbird's HTTP, Discord and Hooks permissions; Hooks grants broad access. Only install copies from a source you trust. The plugin does not request a Discord token or download executable code.

Network requests retrieve Last.fm now-playing data using the configured username and API key, optionally fetch the public Last.fm profile for artwork, and retrieve or proxy Discord application artwork. Presence updates use the existing native Discord session. The username is intentionally shared in the optional profile link.

Publishing is opt-in. The plugin checks the signed-in account, the global activity-sharing setting and outgoing presence status. These checks are not atomic with gateway transmission, and per-server privacy is not independently verified. The legacy settings endpoint may become unavailable; publication then fails closed. Masked fields do not guarantee encryption at rest. Native request deadlines bound JavaScript waiting but cannot cancel underlying requests. Clearing on unload is best effort; pause and verify remote clearing before removal.

Do not include real API keys, account identifiers, tokens, screenshots, local configuration or debug logs in issue reports. Report suspected security issues privately to the repository maintainer when possible, and rotate any exposed credentials.

The automated tests simulate the runtime; they are not a security audit of Sunbird or Discord Phoenix.

For the standalone security policy, see [SECURITY.md](SECURITY.md).

## Compatibility

The desktop publishing approach was verified on Windows in earlier revisions. v0.3.7 has mocked regression coverage but still needs live verification. macOS and Linux are untested. Mobile publishing is not supported. Modified Discord clients may carry account enforcement risk.

## Tests

Requires Node.js 22 or newer. No external dependencies.

```sh
node --check lastfm-rich-presence.js
node tests/lastfm.test.cjs
```

Tests use a simulated Phoenix runtime and synthetic credentials. They do not authenticate to Discord or Last.fm.

