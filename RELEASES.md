# Versioned source and integrity

The links below pin immutable Git commits rather than tracking a branch. These are versioned source snapshots, not GitHub Release objects. v0.3.8 is reported working on Windows; v0.3.9 is an optional UI preview pending live testing.

| Version | Source | Status |
| --- | --- | --- |
| 0.3.9 preview | [Pinned JavaScript](https://raw.githubusercontent.com/adriantechguy/sunbird-lastfm/ec1c93cb77d85ea977d0448b5d04d641669f8c6d/lastfm-rich-presence.js) | Optional API key setup shortcut; not live-tested |
| 0.3.8 | [Pinned JavaScript](https://raw.githubusercontent.com/adriantechguy/sunbird-lastfm/14396dfab1931b2d256cd272b9a534cc7f8a640b/lastfm-rich-presence.js) | Current version; Windows-tested |
| 0.3.7 | [Pinned JavaScript](https://raw.githubusercontent.com/adriantechguy/sunbird-lastfm/3f094c29ae72a2d1901be4db7ca8e2300f5553ff/lastfm-rich-presence.js) | Historical rollback snapshot |

## SHA-256

**0.3.9 preview** (commit `ec1c93cb77d85ea977d0448b5d04d641669f8c6d`)

```text
d2515a90e2604d6bd235e01bfeb3cf0de530dbe5c5ae2c9a2cf3be012fdb5957
```

**0.3.8** (commit `14396dfab1931b2d256cd272b9a534cc7f8a640b`)

```text
1311c6c99de1f87701be3fcf5b78767d71f4e84deab1f4ea69d6c7741353fbb5
```

**0.3.7** (commit `3f094c29ae72a2d1901be4db7ca8e2300f5553ff`)

```text
e7f5369fbe0efbba72de38dcd2672077dc1132e20444cf1ca9db7a2e95b52a42
```

## Verify before installing

Download the exact commit-pinned URL and compare the SHA-256 of the file with the corresponding value above. Do not install if it differs. The checksums were calculated from the local source, whose Git blob hashes were matched against the raw GitHub source. They are not digital signatures or proof of security.

**Windows PowerShell**

```powershell
curl.exe -fL "https://raw.githubusercontent.com/adriantechguy/sunbird-lastfm/14396dfab1931b2d256cd272b9a534cc7f8a640b/lastfm-rich-presence.js" -o lastfm-rich-presence.js
(Get-FileHash -Algorithm SHA256 .\lastfm-rich-presence.js).Hash.ToLower()
```

**macOS / Linux**

```sh
curl -fL "https://raw.githubusercontent.com/adriantechguy/sunbird-lastfm/14396dfab1931b2d256cd272b9a534cc7f8a640b/lastfm-rich-presence.js" -o lastfm-rich-presence.js
shasum -a 256 lastfm-rich-presence.js
```

Import the verified local file using Sunbird's plugin manager. If using URL installation instead, paste the commit-pinned URL. URL installation does not automatically check the published checksum.

## Rollback

Pause and clear the current plugin, verify its activity is gone, then uninstall it and install the desired pinned snapshot. v0.3.7 has older limitations, including unnecessary Last.fm polling on mobile; prefer v0.3.8 when it works on your desktop build.

## Maintainer release checklist

Before publishing another version, review the diff, run the regression suite, verify live behavior and scan for personal data. Record the exact source commit and SHA-256. Use signed commits or tags where practical, enable account 2FA and private vulnerability reporting, and protect the main branch and release tags. A commit pin protects against ordinary subsequent branch changes; it does not replace trust in the initial source, the host, or the repository documentation.
