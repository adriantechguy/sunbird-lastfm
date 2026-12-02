# Security and privacy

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
