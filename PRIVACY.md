# Privacy policy

Last updated: December 2, 2026 (includes proposed v1.1.0 behavior)

Last.fm Rich Presence for Sunbird is an unofficial, open-source plugin that runs locally in a modified Discord client. It has no maintainer-operated backend, analytics or telemetry. The maintainer does not receive your credentials or listening activity through the plugin.

## Data and purpose

| Data | Purpose and destination |
| --- | --- |
| Last.fm username and API key | Stored locally by Sunbird; sent over HTTPS to Last.fm to retrieve recent tracks. The API requires the key in the URL query. |
| Track, artist, album, links and approximate elapsed time | Processed in memory and sent to Discord as Rich Presence when publishing is enabled and global sharing is verified. |
| Validated album artwork URLs | Sent to Discord's artwork proxy for display; Discord may fetch the image from Last.fm's image CDN. In v1.1.0, **Share album covers** can disable this transfer independently of the application logo. |
| Discord account ID and activity-sharing settings | Read through the signed-in Phoenix session to verify ownership and whether publishing is appropriate. No direct token reads. |
| Preferences, public application ID and optional logo asset ID | Stored locally by Sunbird; application/asset identifiers select Discord presence artwork. |
| Pause flag | Stored in the plugin's local storage. |
| Optional safe diagnostic report (v1.1.0) | Generated locally only when requested; copied to the clipboard or shown in a local sheet. Contains platform, fixed status labels, approximate refresh age, retry and artwork/authorization status, and selected on/off controls. No track names, artists, usernames, keys, account/application IDs, raw URLs, listening-history records, or raw error payloads. |

The v1.1.0 diagnostic export is not automatically transmitted. Status categories may still reveal whether the plugin is active or music is playing; review the report before sharing. Clipboard history, synchronization, or other apps may retain copied text. The ordinary on-screen Diagnostics view and now-playing command still show current listening metadata; do not share unredacted screenshots.

Profile sharing is off by default; enabling it discloses your Last.fm username. Catalogue links can reveal what you listen to. Your presence may be visible to other Discord users; per-server privacy is not independently verified. Clearing remote activity is best effort. Last.fm and Discord process data under their own policies: [Last.fm privacy](https://www.last.fm/legal/privacy) and [Discord privacy](https://discord.com/privacy).

## Retention and removal

The plugin does not keep a listening history on disk. Transient activity and artwork references are cached in memory and cleared on unload. In v1.1.0 they are also invalidated on pause, permission/identity loss, sleep or clock discontinuity, and credential changes. Publication markers are opaque in-memory generations rather than retained serialized activities. The host retains configured preferences until removed; an in-flight operation may hold temporary data until it settles because the host cannot cancel it. Application-logo metadata and public cover references have bounded in-memory lifetimes; disabling cover sharing prevents new cover-proxy calls, not deletion of previously sent URLs or service-side artwork. Optional adaptive idle polling changes the timing of Last.fm requests, but not the account/privacy verification requirements. No additional service or persistent listening-history store is introduced. Sunbird stores settings locally in JSON without application-level encryption; its host logs, backups and service-side records are outside the plugin's control.

For v1.1.0, an observed Invisible/offline outgoing gateway status blocks fresh Last.fm polling until a visible status is observed and account/privacy checks succeed, or a new session is verified. This is an additional guard, not proof of per-server privacy or atomic remote clearing.

To stop sharing, choose **Pause and clear presence**, verify the activity disappears, and turn off **Publish Rich Presence**. To remove credentials, edit the Last.fm username and API key fields to empty values and save them. Uninstall the plugin to remove its saved settings on the reviewed Sunbird runtime. The separate local pause flag, host backups or logs may persist; consult Sunbird's documentation for host-level data removal. Revoke or rotate the API key through [Last.fm API accounts](https://www.last.fm/api/accounts) if necessary. Requests already sent and data retained by the services cannot be erased by the plugin.

## Questions and security

For privacy or deletion assistance, use the [repository's issue tracker](https://github.com/adriantechguy/sunbird-lastfm/issues) for non-sensitive questions, or request a private contact method. Report vulnerabilities through [Security Advisories](https://github.com/adriantechguy/sunbird-lastfm/security/advisories) if private reporting is available. Never include keys, tokens, private account identifiers or unredacted logs. If using v1.1.0, prefer **Copy safe diagnostics** and review its contents before posting. We will review reports on a best-effort basis; the maintainer cannot delete records held by Last.fm or Discord.

This policy does not grant permission to use either service or third-party artwork. See [SECURITY.md](SECURITY.md) for limitations, including modified-client and service terms.
