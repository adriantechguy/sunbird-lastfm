# Security and privacy

The plugin needs Sunbird's HTTP, Discord and Hooks permissions; Hooks grants broad access. Only install copies from a source you trust. The plugin does not request a Discord token or download executable code.

Network requests retrieve Last.fm now-playing data using the configured username and API key, optionally fetch the public Last.fm profile for artwork, and retrieve or proxy Discord application artwork. Presence updates use the existing native Discord session. The username is intentionally shared in the optional profile link.

Publishing is opt-in. The plugin checks the signed-in account, the global activity-sharing setting and outgoing presence status. These checks are not atomic with gateway transmission, and per-server privacy is not independently verified. The legacy settings endpoint may become unavailable; publication then fails closed. Masked fields do not guarantee encryption at rest. Native request deadlines bound JavaScript waiting but cannot cancel underlying requests. Clearing on unload is best effort; pause and verify remote clearing before removal.

Do not include real API keys, account identifiers, tokens, screenshots, local configuration or debug logs in issue reports. Report suspected security issues privately to the repository maintainer when possible, and rotate any exposed credentials.

The automated tests simulate the runtime; they are not a security audit of Sunbird or Discord Phoenix.
