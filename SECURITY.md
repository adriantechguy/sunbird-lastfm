# Security and privacy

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
