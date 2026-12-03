# Privacy policy

Last updated: December 2, 2026 (covers v1.2.2 stable)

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

## v1.2.0 additions

Generic listening privacy mode is opt-in: Last.fm still receives your username and API key and returns recent-track data, but the plugin retains only a generic playing indicator after processing the response. Discord receives a generic activity and Last.fm homepage attribution, with no track, artist, album, profile link, custom heading, cover, logo asset, or timer. Discord can still display the application identity and observers can infer listening status and timing. This does not make activity sharing anonymous.

Temporary pause clears activity and caches and stops Last.fm polling. Its deadline is held in memory; the existing local paused flag is persisted by Sunbird on a best-effort basis. Reloading leaves the plugin paused rather than automatically resuming a new session, when the host successfully saved the flag. Automatic resume during the same session requires fresh account and privacy verification. Remove credentials (guided) pauses, clears transient state and provides removal instructions; Sunbird's documented secret settings are read-only to the plugin, so users must erase and save both fields manually. This is not a secure memory wipe or deletion of host backups, logs, or service-side data.

Sample preview and connection status are local sheets; sample preview uses fictional track data and does not fetch images or publish, though a configured custom heading may contain personal text. Safe diagnostics additionally include aggregate request, cache and scheduler counts, pause and conflict categories. Those counts can reveal usage patterns; review them before sharing. No automatic collection or upload occurs. Expired artwork cache references are periodically removed, and the cache is bounded and least-recently-used. Publication-owner mismatch immediately invalidates cached authorization. Manual logo IDs require membership in the selected application's returned asset list; this is not proof of artwork rights or ownership.

The elapsed timer uses local successful observation times, with bounded estimates for short transitions. Exact start timestamps may be visible to Discord when the elapsed timer is enabled. Generic privacy mode suppresses them; authorization loss invalidates timing state. The local safe diagnostic report includes only a timing category, not exact timestamps. The tested source retains its immutable privacy-policy link for byte-identical promotion; this current document clarifies the same data-handling behavior.

## v1.2.1 stable maintenance release

Settings changes immediately discard cached listening details. Local diagnostics and the now-playing command also require current settings and authorization, so silent edits cannot display stale track information. Previously opened native sheets, clipboard contents, and already published service-side data are not retroactively erased. Unknown or malformed outgoing presence frames suspend new Last.fm reads until a supported visible frame (or a new session) and renewed authorization. A timed-out owner lookup revokes cached authorization without treating an unresolved host operation as cancelled. Malformed privacy-mode values default to generic sharing; other optional disclosures require explicit boolean true. Temporary pause becomes a manual pause after a detected clock discontinuity, including an extended sleep gap, rather than resuming unexpectedly. No new persistent data, permissions or network destinations are introduced. In-flight native operations and credential-bearing settings cannot be securely zeroized by the plugin.

Delayed artwork operations cannot repopulate purged caches: writes require the current cache generation and current authorization and track guard. Generic mode skips artwork classification and masks artwork, proxy and logo labels in local and exported diagnostics, including silent setting changes. Aggregate cache and request counters remain available and may reflect usage patterns; review before sharing. The promoted source retains its original immutable privacy-policy link for byte-identical release; this updated policy documents the final fixes.

## v1.2.2 maintenance release

A temporary pause keeps an in-memory preference snapshot (including references to the configured username and API key) only until cancellation or expiry. Observed changes to settings, including silent changes while paused, cancel automatic resume; reload, account/session invalidation and clock discontinuities also cancel it. The paused flag remains set. Explicit user enable/resume is permitted with renewed authorization. Changes that happen and revert entirely between observations cannot be detected. The snapshot is never logged, exported, persisted or transmitted. JavaScript does not guarantee memory zeroization.

For selected cosmetic settings (heading, member-list display, listening label, logo and logo asset), the plugin may retain a short-lived in-memory artist/title and previous timing observation to preserve elapsed time. It cannot publish from that seed alone: a fresh authorized Last.fm poll must confirm the same artist and title within the normal polling window. The seed expires or is discarded on noncosmetic settings changes, privacy or account loss, pause, outage, unload and clock discontinuity. No new network destination, persistent data or permission is introduced.
