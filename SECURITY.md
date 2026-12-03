# Security and privacy

This unofficial plugin is experimental, AI-assisted and has not received an independent professional security audit. It runs in a modified Discord client with the `http`, `discord` and `hooks` permissions. Review the source and the installation URL before granting permissions.

v1.2.2 is the stable maintenance patch. 134 regression groups passed in all six native CI environments ([run 47026862739](https://github.com/adriantechguy/sunbird-lastfm/actions/runs/47026862739)). The maintainer requested direct stable promotion; v1.2.1 passed all 14 live desktop checks, but separate live testing of v1.2.2 is not yet reported. No independent professional audit or guarantee of all host behavior. Please include the exact plugin and Sunbird/Phoenix build when reporting an issue.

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
- Published activity contains track, artist and optional album information, links and an approximate elapsed time. Enabling profile sharing intentionally exposes your Last.fm username to viewers. When optional profile and track buttons are disabled or invalid, v0.4.3 uses a non-personal homepage button; v1.0.0 uses a catalogue link where possible.
- Credentials are masked in settings. Sunbird's [settings persistence implementation](https://github.com/sunbird-tools/sunbird/blob/b90101e0b25fc8cfc006fff6f94f1b57c03dcd0c/crates/runtime/src/js/mod.rs) serializes settings to a local JSON choices file without application-level encryption. Its [console implementation](https://github.com/sunbird-tools/sunbird/blob/b90101e0b25fc8cfc006fff6f94f1b57c03dcd0c/crates/runtime/src/console.rs) redacts secret values and URL-encoded forms, but complete native logging redaction is not guaranteed. Protect local configuration and never publish it.
- There is no plugin telemetry or maintainer-controlled collection endpoint. Requests are limited by the plugin to Last.fm and Discord. The Create API key and View on GitHub buttons open fixed public URLs on explicit user action, with clipboard/manual fallbacks. Neither includes credentials or starts background requests.
- Artwork references and asset metadata are cached in memory for up to one hour on complete success, five minutes for incomplete application assets in v1.0.0, and one minute on failure, with a bounded cache. No artwork files are stored by the plugin. The reviewed HTTP response interface does not expose response headers, so HTTP cache directives cannot currently be enforced by this plugin.

### Safeguards and limitations

- Publishing is opt-in and fails closed when the cached account identity or global activity-sharing authorization is unavailable. Per-server activity privacy is not independently verified.
- Account verification and gateway transmission cannot be atomic. The host's cached me() result is cross-checked against REST identity, rather than relying on a single cached account source. Cached local account checks occur about every 5 seconds, REST identity about every 120 seconds, and activity-sharing checks about every 30 seconds, subject to latency, backoff and invalidation.
- Privacy and identity failures block new activity. Previously published presence may remain if the native command or account lookup is unavailable. A clear is never intentionally issued for an unknown account.
- Request deadlines bound JavaScript waiting but cannot cancel outstanding native operations. A stalled operation is not duplicated. If it later settles, retries can resume.
- Response-size limits apply after retrieval by the host, not to native network download size or memory usage. Sunbird's current HTTP API does not expose a redirect-control option; the plugin cannot guarantee that the host or Discord's asset proxy refuses redirects.
- Text is bounded to 128 UTF-16 units without splitting a surrogate pair; bidirectional formatting marks and BOM are stripped while legitimate emoji joiners are preserved; generated links use fixed HTTPS destinations and have length limits. The new tests check reflected API keys in selected responses and output paths. Host logging and all conceivable encodings are not covered by these tests.
- On unload, the plugin guards callbacks against further state changes and invokes registration removers when supplied, isolating cleanup errors. The reviewed host API declares phoenix.on() as returning void, so physical listener removal on those builds depends on the runtime. Clearing on unload is best effort. Select **Pause and clear presence** and verify clearing before uninstalling or upgrading. Only run one version at a time; v0.4.x uses a different application ID from v0.3.x. The optional public application ID is validated as a nonzero 17–20 digit unsigned 64-bit decimal string and bound for each plugin load. Invalid IDs block new publication; changing an ID pauses and clears the old activity before reload. Native clearing remains best effort. The value only selects Discord application paths and activity metadata, not arbitrary hosts. Ownership and existence are not independently verified; use only authorized applications.
- Tests use a simulated runtime, not real authenticated accounts. Neither the plugin nor the underlying modified client has received an independent security audit.

See [PRIVACY.md](PRIVACY.md) for data flows, retention and local removal instructions. The plugin links to the policy on explicit user action.

### Reporting a vulnerability

Use the repository's [Security Advisories page](https://github.com/adriantechguy/sunbird-lastfm/security/advisories) and select **Report a vulnerability** if private reporting is enabled. If the option is absent, request a private contact method from the maintainer without posting vulnerability details publicly. Private reporting has not been independently verified as enabled.

Include the plugin version, OS version, Sunbird/Phoenix build, reproduction steps and expected versus actual behavior. Never include actual Last.fm API keys, Discord tokens, private account IDs, private configuration or unredacted diagnostics or screenshots.

If a credential was exposed, revoke or replace it using the service's account settings; for a potentially exposed Discord token, secure your account and sign out of other sessions. Review Last.fm's current requirements before creating a replacement API key.

Reports are handled on a best-effort basis. No response deadline or bounty is promised.

### Scope

In scope: unexpected credential disclosure by the plugin; publication despite failed account/privacy checks or pause; unsafe handling of track metadata and links; bypass of artwork validation; and plugin-specific supply-chain or parsing flaws.

Out of scope: defects in the underlying services or host, account enforcement for using modified clients, and already-compromised machines. Report upstream defects to their respective maintainers.

### Supply-chain precautions

Use the commit-pinned installation URL and verify the published SHA-256 before importing a local file. Neither a mutable branch nor an ordinary movable tag is an immutable reference. Do not append credentials to an installation URL. The URL installer does not enforce our published checksum. A checksum published in the same repository cannot independently protect against compromise of that repository or its documentation. Prefer independently trusted signed release metadata when available; releases are not currently signed. See [RELEASES.md](RELEASES.md).

### Maintainer application assets

The default is the maintainer-owned application ID `1577714413283049472`. Starting with v0.4.3, the optional application ID field allows users to select their own authorized application. Clear and verify old presence before reloading; resume after reload. A blank field selects the default. The public verification key is not required. No bot token or OAuth client secret is needed. In the [Discord Developer Portal](https://discord.com/developers/applications), optional original or authorized images can be uploaded under Rich Presence / Art Assets with the names `music-large` and `music-small`. v1.0.0 also recognizes `lastfm-large`, `lastfm-small`, `last.fm-large`, `last.fm-small`, `lastfm`, `last.fm`, `logo` and `icon` as appropriate. A single available asset can be reused in either size. An optional numeric logo asset ID must be verified against the selected application's returned asset list. If verification is unavailable, the plugin uses validated named assets or text; artwork rights are not independently verified. Do not enter a third-party application's asset ID. API-provided album artwork or text-only presence remains available without named assets. v0.4.0 album artwork and presence were reported working; the maintainer confirmed logo display on the v0.4.4 candidate after restarting Discord; individual asset configurations remain unverified. Deleting or restricting this application can still break presence. No automatic asset upload occurs. The app must actually have an authorized image asset for the fallback to work; otherwise Discord may show its generic placeholder.

### v1.0.0 hardening

v1.0.0 checks response sizes in both UTF-16 units and UTF-8 bytes after host retrieval, rejects visible non-2xx/redirect responses, uses fixed diagnostic labels instead of remote error text, and backs off for access failures (five minutes) and rate limits (at least two minutes; body retry hints honored up to 24 hours). Unknown or missing REST privacy status blocks polling. Last.fm requests use only the fixed recent-track endpoint and request an identifiable User-Agent. The host may override the header. Native transport cancellation, redirect policy, streaming bounds, final response URL and response headers remain outside the plugin's control.

Album artwork is automatic when publishing is authorized and Share album covers is explicitly enabled (on by default). Disable this independent control to prevent new cover proxy requests. Generic privacy mode suppresses artwork regardless of this setting. Up to two validated Last.fm API image URLs can be tried, subject to rate limits and outstanding requests. Users must have permission to display the artwork; otherwise leave publishing disabled. Every presence includes a Last.fm catalogue attribution link where possible, without exposing the username unless explicitly selected.

The follow-up review additionally invalidates cached activity and in-flight poll results when privacy verification is lost, suppresses unload clearing while an owner lookup is unresolved, and decodes ASCII percent escapes independently when checking for reflected API keys. These are tested with synthetic responses; they cannot make host identity verification and gateway transmission atomic.

v1.0.0 defaults to 15-second Last.fm polling (15, 30, 45, 60, 90 and 120 seconds are selectable); unsupported intervals, including the legacy 16-second value, use 15 seconds. Privacy checks and explicit clearing remain independent of the chosen poll interval. Privacy or pause clearing may bypass a previous publication cooldown once, but repeat clears remain paced and account verification is still required. HTTP 429 establishes a minimum cooldown before attempting to read the response body, so a stalled body cannot postpone it.

v1.0.0 also checks the current settings snapshot before sending requests or injecting cached activity. Silent preference changes invalidate old results and schedule a new poll; invalid profile-sharing opt-ins are treated as disabled. If the presence hook fails to register, network polling is disabled. These checks do not cancel requests already handed to the host.

Unchanged activity metadata is reused temporarily with periodic rebuilding to retry missing assets. Fresh API polling, settings verification and privacy invalidation still apply. The activity comparison key is cached per build.

v1.0.0 avoids account and network checks when credentials are invalid and there is no previous activity to clear. Missing application assets are retried after five minutes; existing privacy verification still governs publication and clearing.

### v1.1.0 preview follow-up

The preview retains existing HTTP, Discord and Hooks permissions, fixed network destinations, opt-in publication and independent authorization checks. No new service, telemetry or persistent listening history is introduced. An observed Invisible/offline gateway status invalidates cached authorization and blocks fresh Last.fm reads until visible status or a new verified session; negative REST privacy responses revoke immediately. Clock discontinuities and expired authorization invalidate cached activity. The account and gateway operations remain non-atomic, and requests already handed to the host cannot be cancelled.

Album-cover proxying can be disabled independently of the application logo. One bounded asynchronous artwork worker retains at most one latest queued job, and checks current authorization, settings and track identity before committing results. Existing remote data cannot be erased. Optional adaptive idle polling does not change privacy verification requirements; normal 30-second publication cooldown applies to artwork and failed retries, with a 15-second floor for distinct tracks after observed successful injection. Native frame observation is not remote delivery confirmation.

**Copy safe diagnostics** constructs a fixed-field report locally and excludes raw errors, URLs, track/artist names, usernames, credentials and account/application identifiers. Clipboard synchronization and status inference remain possible; review before sharing. Ordinary diagnostics still show current track information. Publication bookkeeping uses opaque generation markers instead of retained serialized listening metadata. The plugin cannot guarantee host-level secret encryption, logging redaction or cancellation.

96 regression groups passed in all six native CI environments ([run 47015280105](https://github.com/adriantechguy/sunbird-lastfm/actions/runs/47015280105)); maintainer reported the preview working. The final metadata-only description edit retains complete GPL licensing. No independent audit or platform approval is claimed.

### v1.2.0 stable hardening

- A mismatched fresh owner result during native publication invalidates account and privacy authorization immediately; a known owner mismatch cannot authorize clearing or injection. A fresh verified session is needed before publication resumes.
- The manual logo ID must be a valid unsigned 64-bit snowflake and appear in the selected application's returned asset list. Unavailable or incomplete verification falls back to validated named assets or text. This does not independently prove asset ownership or artwork rights.
- Generic privacy mode overrides appearance, profile, artwork and timer controls and retains only generic playback metadata after parsing. It still queries Last.fm and discloses listening status, service/application identity and activity timing.
- Temporary pause persists the existing paused flag on a best-effort basis, keeps the deadline only in memory and resumes within the same session only after renewed authorization. The host's documented secret settings are read-only; guided removal does not erase saved settings, backups or logs.
- Artwork entries are periodically swept and least-recently-used eviction is bounded to 100 entries. Raw credential values are not added to artwork jobs, but current settings snapshots and in-flight host requests may retain them; JavaScript cannot guarantee zeroization.
- Conflict state is based on observed outgoing frames, not an authoritative live API. Native probes are deferred for 60 seconds after observed conflict; natural frames can restore presence sooner. Capped jitter applies to transient Last.fm failures without shortening rate-limit deadlines.
- Local preview uses fictional track data and no network. Connection status and optional safe diagnostics remain local; aggregate counters may reveal usage patterns. Source-pattern screening in CI checks the current and archived JavaScript without printing matches. It cannot detect all secrets, inspect all Git history or substitute for GitHub secret scanning and push protection.
- Timer starts are derived only from local observation times, never remote timestamp/duration fields. Timing is invalidated on privacy/owner loss, pause or clock discontinuities; the safe report contains only fixed timing labels, not exact timestamps. No additional network destinations, storage or permissions.
- 118 regression groups passed in all six native CI environments (run 47018234269); maintainer completed the ten live validation checks. Promotion preserves the tested source. No new permissions or services, independent audit, signed tags or verified platform approval.

### v1.2.1 stable maintenance release

The maintenance release immediately clears local listening state on settings changes and gates local diagnostics on current authorization and preferences. Already displayed sheets and remote records cannot be erased. Unknown or malformed outgoing gateway frames block fresh polling; recovery requires a supported visible frame or renewed session and fresh checks. Owner lookup timeouts revoke cached authorization without cancelling the unresolved operation. Invalid privacy-mode values fail to generic activity, and optional disclosure flags require explicit true. Late artwork/native diagnostics are guarded by generation checks, and unloaded callbacks cannot initiate new work. Temporary pause becomes manual after a clock discontinuity to prevent premature automatic resume. The source credential screen adds provider-token and credential-bearing-URL patterns and synthetic self-tests; it remains a narrow screen, not comprehensive secret scanning. Cache writes additionally require the current cache generation and authorization/track guard, including after API failures; generic mode suppresses image classification and artwork diagnostic labels. The timer algorithm and permissions are unchanged. 129 regression groups passed in native CI (run 47021803285); all 14 maintainer live validation checks completed. No independent audit or guaranteed memory zeroization.

### v1.2.2 maintenance release

Observed settings changes and account/session invalidation cancel temporary automatic resume. A short-lived preference snapshot includes references to credentials while the timer is active; it is never persisted or exported and is discarded on cancellation or expiry. Edits that revert between observations cannot be detected. Cosmetic timing continuity retains only a bounded artist/title/timing seed, never authorizes publication by itself and requires a fresh matching authorized track observation. All other changes and invalidation paths purge the seed. No new permissions, destinations or persistent storage. 134 regression groups passed in all six native CI environments ([run 47026862739](https://github.com/adriantechguy/sunbird-lastfm/actions/runs/47026862739)). No separate live validation or independent audit of this patch is claimed.

### Repository security controls

Enable private vulnerability reporting and secret scanning / push protection in the repository settings when available. The maintainer must verify these account-side settings; a source commit cannot enable them. Use a locally controlled signing key for signed release tags after validation. Never share the private signing key. [Settings](https://github.com/adriantechguy/sunbird-lastfm/settings/security_analysis) · [Advisories](https://github.com/adriantechguy/sunbird-lastfm/security/advisories).

### Service terms and attribution

Discord's [platform manipulation policy](https://discord.com/safety/platform-manipulation-policy-explainer) prohibits client modifications. This plugin requires a modified client and undocumented endpoints; disclosure does not confer approval. The treatment of a public application ID embedded in open source under the [Developer Terms](https://support-dev.discord.com/hc/en-us/articles/8562894815383-Discord-Developer-Terms-of-Service) remains unresolved. The optional ID is not a token or secret. No written Discord or Last.fm permission has been verified. Obtain clarification on public display, marks, artwork, polling and caching before representing this as service-compliant.

Use is subject to the [Last.fm API terms](https://www.last.fm/api/tos), brand requirements and applicable service terms. Use non-commercially unless separately authorized. Listening data is attributed to Last.fm with a link, without exposing the username unless profile sharing is enabled. The official localized API terms (https://www.last.fm/tr/api/tos, clauses 2.7 and 7) require appropriate catalogue/profile links, written approval for public pages and use of supplied marks, and applicable brand guidelines. Whether Discord presence constitutes a public page has not been established. The terms also require caching according to HTTP response headers, which the current host API does not expose. The current English terms and brand resources were not fully retrievable; seek written clarification from Last.fm about public presence, artwork and marks before distributing on that basis. Do not represent this plugin as approved by Last.fm. Do not assume permission to use third-party logos or album artwork; GPL covers software, not these rights.
