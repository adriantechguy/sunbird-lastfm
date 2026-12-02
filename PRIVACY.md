# Privacy policy

Last updated: December 2, 2026

Last.fm Rich Presence for Sunbird is an unofficial, open-source plugin that runs locally in a modified Discord client. It has no maintainer-operated backend, analytics or telemetry. The maintainer does not receive your credentials or listening activity through the plugin.

## Data and purpose

| Data | Purpose and destination |
| --- | --- |
| Last.fm username and API key | Stored locally by Sunbird; sent over HTTPS to Last.fm to retrieve recent tracks. The API requires the key in the URL query. |
| Track, artist, album, links and approximate elapsed time | Processed in memory and sent to Discord as Rich Presence when publishing is enabled and global sharing is verified. |
| Validated album artwork URLs | Sent to Discord's artwork proxy for display; Discord may fetch the image from Last.fm's image CDN. |
| Discord account ID and activity-sharing settings | Read through the signed-in Phoenix session to verify ownership and whether publishing is appropriate. No direct token reads. |
| Preferences, public application ID and optional logo asset ID | Stored locally by Sunbird; application/asset identifiers select Discord presence artwork. |
| Pause flag | Stored in the plugin's local storage. |

Profile sharing is off by default; enabling it discloses your Last.fm username. Catalogue links can reveal what you listen to. Your presence may be visible to other Discord users; per-server privacy is not independently verified. Clearing remote activity is best effort. Last.fm and Discord process data under their own policies: [Last.fm privacy](https://www.last.fm/legal/privacy) and [Discord privacy](https://discord.com/privacy).

## Retention and removal

The plugin does not keep a listening history on disk. Transient activity and artwork references are cached in memory and cleared on unload. Sunbird stores settings locally in JSON without application-level encryption; its host logs, backups and service-side records are outside the plugin's control.

To stop sharing, choose **Pause and clear presence**, verify the activity disappears, and turn off **Publish Rich Presence**. To remove credentials, edit the Last.fm username and API key fields to empty values and save them. Uninstall the plugin to remove its saved settings on the reviewed Sunbird runtime. The separate local pause flag, host backups or logs may persist; consult Sunbird's documentation for host-level data removal. Revoke or rotate the API key through [Last.fm API accounts](https://www.last.fm/api/accounts) if necessary. Requests already sent and data retained by the services cannot be erased by the plugin.

## Questions and security

For privacy or deletion assistance, use the [repository's issue tracker](https://github.com/adriantechguy/sunbird-lastfm/issues) for non-sensitive questions, or request a private contact method. Report vulnerabilities through [Security Advisories](https://github.com/adriantechguy/sunbird-lastfm/security/advisories) if private reporting is available. Never include keys, tokens, private account identifiers or unredacted logs. We will review reports on a best-effort basis; the maintainer cannot delete records held by Last.fm or Discord.

This policy does not grant permission to use either service or third-party artwork. See [SECURITY.md](SECURITY.md) for limitations, including modified-client and service terms.
