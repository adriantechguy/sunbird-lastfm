# v0.4.4 preview: desktop verification

Use a test account if available. Modified clients carry account-enforcement risk. Do not share credentials, private logs or screenshots containing personal data. Pause and verify clearing before replacing a plugin; do not run two versions together.

Record OS, Sunbird/Phoenix build, plugin commit, date and pass/fail for each case, on Windows and macOS. Linux is optional and remains unverified.

| Scenario | Expected behavior |
| --- | --- |
| Valid Last.fm Pro-owned key, publishing enabled | Now-playing appears; song changes update; idle clears |
| Activity sharing off, Invisible, pause or publish disabled | Existing activity clears if host responds; no further polling while blocked |
| Resume and restore sharing | Activity returns after authorization and next poll |
| Wrong key, expired Pro access or unavailable user | Activity clears; safe diagnostics explain access failure; no rapid retry |
| Brief network interruption, reconnect | Activity clears on error; retry and recover without reload if host settles |
| Other music or game activity | Configured conflicts respected; unrelated activities preserved |
| Profile sharing off; track and clickable settings off | Catalogue attribution still links to Last.fm; username absent |
| Artwork disabled | No artwork proxy call; authorized application icon or text only |
| Authorized artwork enabled | Valid cover resolves; invalid/missing cover falls back without blocking presence |
| Change application ID | Pause, verify old activity clears, reload, resume; correct app publishes |
| Unload | Verify activity clears; if stalled, reload client and verify |

Automated mocks cover 429s, malformed and oversized responses, API errors and native hangs. Do not deliberately generate real rate limits or abuse production services. CI does not run Phoenix or prove live behavior.

Report redacted observations only. A release must not claim desktop testing until these checks have actually been completed.
