# Security and privacy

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
- Credential fields are masked in the settings UI. Sunbird's current [settings persistence implementation](https://github.com/sunbird-tools/sunbird/blob/b90101e0b25fc8cfc006fff6f94f1b57c03dcd0c/crates/runtime/src/js/mod.rs) serializes settings to a local JSON choices file without application-level encryption. Its [console implementation](https://github.com/sunbird-tools/sunbird/blob/b90101e0b25fc8cfc006fff6f94f1b57c03dcd0c/crates/runtime/src/console.rs) redacts secret values, including their URL-encoded forms, but this does not guarantee redaction in every native logging path. Protect your local configuration and never publish it.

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

### Later preview builds

The latest development preview is v0.4.3. See its [security policy](https://github.com/adriantechguy/sunbird-lastfm/blob/v0.4.3-preview/SECURITY.md) for changes including removal of profile scraping, the maintainer-owned application, metadata hardening, user-triggered GitHub shortcut and an optional editable application ID. This policy describes the recommended v0.3.9 build on main.
