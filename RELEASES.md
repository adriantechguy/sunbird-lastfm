# Versioned source and integrity

The links below pin immutable Git commits rather than tracking a branch. These are versioned source snapshots, not GitHub Release objects. v1.2.2 is the stable maintenance patch, promoted at the maintainer's request after regression testing. 134 regression groups passed in all six native CI environments ([run 47026862739](https://github.com/adriantechguy/sunbird-lastfm/actions/runs/47026862739)). Separate live desktop validation of this patch has not been reported; v1.2.1 previously passed all 14 live checks. Older snapshots remain available for rollback. [Browse all former builds](archive/README.md), including the recovered v0.2.1 and separately labeled development variants.

| Version | Source | Status |
| --- | --- | --- |
| 1.2.2 | [Pinned JavaScript](https://raw.githubusercontent.com/adriantechguy/sunbird-lastfm/9f912fe8c4fc3a6320d744eb3583e5672741cff9/lastfm-rich-presence.js) | Current stable; 134 regression groups; six native CI jobs passed; new live validation not yet reported |
| 1.2.1 | [Pinned JavaScript](https://raw.githubusercontent.com/adriantechguy/sunbird-lastfm/c43822b7e2367d6836660a451020af8af9d4ba79/lastfm-rich-presence.js) | Previous stable; 129 regression groups; six native CI jobs passed; 14 live validation checks completed |
| 1.2.0 | [Pinned JavaScript](https://raw.githubusercontent.com/adriantechguy/sunbird-lastfm/2700afebbb869157fa9e8a83421f57b7b17777f8/lastfm-rich-presence.js) | Previous stable; 118 regression groups; six native CI jobs passed; maintainer live validation completed |
| 1.1.0 preview | [Pinned JavaScript](https://raw.githubusercontent.com/adriantechguy/sunbird-lastfm/a67cec59b1cb58ff74944698b84efc4474bcedfe/lastfm-rich-presence.js) | 96 regression groups; all six native CI jobs passed; maintainer reported working |
| 1.0.1 | [Pinned JavaScript](https://raw.githubusercontent.com/adriantechguy/sunbird-lastfm/c3a140f0a9034c083e3a6fc36ec6d31c9438727f/lastfm-rich-presence.js) | Previous stable; version-only patch; 83 mocked regression groups passed |
| 1.0.0 | [Pinned JavaScript](https://raw.githubusercontent.com/adriantechguy/sunbird-lastfm/227f74c119ef767444ad0f0b73cb92f58b96bf60/lastfm-rich-presence.js) | Previous stable; candidate tested on Windows/macOS |
| 0.4.4-hardened | [Pinned JavaScript](https://raw.githubusercontent.com/adriantechguy/sunbird-lastfm/e4b4572de7a995be167061f992d3f05e3aff0bc2/lastfm-rich-presence.js) | Historical desktop-tested candidate; internal version 0.4.4; experimental timer excluded |
| 0.4.3 | [Pinned JavaScript](https://raw.githubusercontent.com/adriantechguy/sunbird-lastfm/54bb08e87304a9ffb9f97c0906e32ee75fe6ba2a/lastfm-rich-presence.js) | Previous stable; Windows/macOS tested; 49 mocked test groups |
| 0.4.2 preview | [Pinned JavaScript](https://raw.githubusercontent.com/adriantechguy/sunbird-lastfm/dbd4468555f9d063be8d5e4c6c13021f705ff3c6/lastfm-rich-presence.js) | Historical preview; 45 mocked test groups |
| 0.4.1 preview | [Pinned JavaScript](https://raw.githubusercontent.com/adriantechguy/sunbird-lastfm/47bcafdf9f573a26d11501adc37cab6c870b2ef6/lastfm-rich-presence.js) | Historical preview; 42 mocked test groups |
| 0.4.0 preview | [Pinned JavaScript](https://raw.githubusercontent.com/adriantechguy/sunbird-lastfm/d6773be0f008f2910d8804c08db5c8d6be96e3a9/lastfm-rich-presence.js) | New application ID; 38 mocked tests; maintainer reported working |
| 0.3.9 | [Pinned JavaScript](https://raw.githubusercontent.com/adriantechguy/sunbird-lastfm/60df2f01589f470135ffa030a430afb2a3e4d61c/lastfm-rich-presence.js) | Previous version; Windows and macOS tested |
| 0.3.8 | [Pinned JavaScript](https://raw.githubusercontent.com/adriantechguy/sunbird-lastfm/8859dabf31091491ae9466e774437b55c35ce222/lastfm-rich-presence.js) | Previous version; Windows-tested |
| 0.3.7 | [Pinned JavaScript](https://raw.githubusercontent.com/adriantechguy/sunbird-lastfm/3f094c29ae72a2d1901be4db7ca8e2300f5553ff/lastfm-rich-presence.js) | Historical rollback snapshot |

The 0.4.4-hardened label identifies the original tested v0.4.4 snapshot; its internal version has not been retroactively changed.

## Pre-repository development history

The following builds were developed before the public repository was created. Recovered source is archived for historical reference only; do not install these obsolete builds. The archived JavaScript retains the original implementation and version metadata, with GPLv3 license text, attribution and archival warnings added. Credential settings have blank defaults; source was reviewed for embedded credentials and personal data. Old public application IDs are historical references, not authorization to use another application's assets. Private configuration, account data, credentials, logs and conversation transcripts are not included.

| Version | Source | Milestone |
| --- | --- | --- |
| 0.3.6 | [Archived source](https://github.com/adriantechguy/sunbird-lastfm/blob/5018d31a7538e203bb5175eb1ef8e762c1a3b7a3/archive/v0.3.6/lastfm-rich-presence.js) | Further account and privacy verification, request deadlines, rate-limit handling, authorization invalidation and artwork URL validation. |
| 0.3.5 | [Archived source](https://github.com/adriantechguy/sunbird-lastfm/blob/5018d31a7538e203bb5175eb1ef8e762c1a3b7a3/archive/v0.3.5/lastfm-rich-presence.js) | Authorization and privacy safeguards, bounded requests and artwork/publishing improvements. |
| 0.3.4 | [Archived source](https://github.com/adriantechguy/sunbird-lastfm/blob/5018d31a7538e203bb5175eb1ef8e762c1a3b7a3/archive/v0.3.4/lastfm-rich-presence.js) | Desktop-tested revision of the automatic presence implementation. |
| 0.3.3 | [Archived source](https://github.com/adriantechguy/sunbird-lastfm/blob/5018d31a7538e203bb5175eb1ef8e762c1a3b7a3/archive/v0.3.3/lastfm-rich-presence.js) | Rollback to the working v0.3.1 behavior after the button regression. |
| 0.3.2 | [Archived source](https://github.com/adriantechguy/sunbird-lastfm/blob/5018d31a7538e203bb5175eb1ef8e762c1a3b7a3/archive/v0.3.2/lastfm-rich-presence.js) | Experimental button changes; a regression prompted the subsequent rollback. |
| 0.3.1 | [Archived source](https://github.com/adriantechguy/sunbird-lastfm/blob/5018d31a7538e203bb5175eb1ef8e762c1a3b7a3/archive/v0.3.1/lastfm-rich-presence.js) | Working automatic desktop presence and clearing, album metadata, artwork and elapsed timer. |
| 0.2.1 | [Archived source](https://github.com/adriantechguy/sunbird-lastfm/blob/6741a7cdace50027f00135b496caa3174f437d97/archive/v0.2.1/lastfm-rich-presence.js) | Recovered complete pasted development source; artwork fixes and native-command diagnostics. |
| 0.2.0 | [Archived source](https://github.com/adriantechguy/sunbird-lastfm/blob/5018d31a7538e203bb5175eb1ef8e762c1a3b7a3/archive/v0.2.0/lastfm-rich-presence.js) | Expanded visual presentation, album artwork, links and diagnostics; automatic publishing was still limited. |
| 0.1.0 | [Archived source](https://github.com/adriantechguy/sunbird-lastfm/blob/5018d31a7538e203bb5175eb1ef8e762c1a3b7a3/archive/v0.1.0/lastfm-rich-presence.js) | Initial proof of concept: Last.fm now-playing, experimental desktop presence and local mobile preview. |

The v0.1.0, v0.2.0 and v0.3.1–v0.3.6 sources were recovered from preserved development files and archived with notices. The complete v0.2.1 source was subsequently recovered from a saved pasted-text artifact; the archived copy adds the GPL license and archival notices. No separate v0.3.0 artifact was verified; numbering gaps are not assumed to be releases. v0.3.7 was the first version originally committed to the public repository. Earlier source was archived retrospectively. Intermediate builds with the same version number are not treated as distinct releases; two separately labeled v0.4.4 development variants are also preserved in the archive. Use the current stable source rather than these historical development builds.

### Historical source integrity

The eight earlier archives are pinned to commit `5018d31a7538e203bb5175eb1ef8e762c1a3b7a3`; v0.2.1 is pinned to `6741a7cdace50027f00135b496caa3174f437d97`. These hashes refer to the licensed archival copies, not the original private file bytes.

| Version | SHA-256 |
| --- | --- |
| 0.3.6 | `7f738b66a5ab406e92178de8eb917f6128f03a6e2ad28cdb01243b4975b64850` |
| 0.3.5 | `63f4c41ea9239b7b4fcb3d20477b8264bd6bcbbb7879829b4fed39a8eda18b0d` |
| 0.3.4 | `63c6ff1106f7f0543e2667fe217adf3816ab76a4965b268f84b4d9b0940c7f65` |
| 0.3.3 | `d3d37fcbf7dace5aa5e0cf5bf1a802cfbfaed8b068fe5b27eb39dbc8435b996a` |
| 0.3.2 | `a678346b6ebc4d333c1c7be27eb49f8580b11302819d2634d869cc0fef527071` |
| 0.3.1 | `c0212e99981b3cf8788f3954d13a3e3e48aba19ca26058bc5ae604bc156274e8` |
| 0.2.1 | `1ff9745920a35d5ae633b1326f84aadae3aefb3110f439ce1b925e1ac73eec27` |
| 0.2.0 | `42731b7044109041aa79d2c0f2976fe7d5790e1e389b0e7d9ef9410b5d3b5e2b` |
| 0.1.0 | `f58c869b90d53349a04a90db0897618f3cfd112e4bb66dc35f47315c5ba7b293` |

## Superseded v1.2.0 preview

The pre-timer build (internal version 1.2.0) is retained for historical reference, not recommended installation: [archived source](archive/v1.2.0-pre-timer/lastfm-rich-presence.js), original commit `71f945a674cef8da692169c6fa056217a57014ec`, SHA-256 `6cf1fc91b2c337ff327060e549f5083b072730e14cf4721f98fe877c1dc83fbc`. The v1.2.0 stable snapshot uses the exact final tested timer revision. [Archive index](archive/README.md).

## Superseded v1.2.1 maintenance preview

The pre-cache-fix candidate (internal version 1.2.1) is retained for historical reference, not recommended installation: [archived source](archive/v1.2.1-pre-cache-fix/lastfm-rich-presence.js), original commit `dfa5f8e52fef2ff9d79a37392a9556389ace9b70`, SHA-256 `675df6995caf863b7453216a6a0196cd675c76d6c5606d365d7174f6f5f4fb69`. The previous stable [v1.2.0](archive/v1.2.0/lastfm-rich-presence.js) is also archived. Intermediate development commits remain in Git history rather than duplicating every edit in the archive.

## SHA-256

**1.2.2 (stable)** (commit `9f912fe8c4fc3a6320d744eb3583e5672741cff9`)

```text
b7a03e5cd26d414b9ef2c5487d0853f8f0e68dd37598cb773bf5e1c69a2d606b
```

**1.2.1 (previous stable)** (commit `c43822b7e2367d6836660a451020af8af9d4ba79`)

```text
853a75fe8b03da4fa22a9fb910cd1cc3a3511cfd44bfedc107f6382b4c37da98
```

**1.2.0 (previous stable)** (commit `2700afebbb869157fa9e8a83421f57b7b17777f8`)

```text
ae65911366dceda7f2d6316a7213a5c2c102b3b4e876778888c17faf389cf6ce
```

**1.1.0 preview** (commit `a67cec59b1cb58ff74944698b84efc4474bcedfe`)

```text
785a92170f46543a82e18567d55b1ccd9851ac9bbdcf39bd1f2f2c95d27754d8
```

**1.0.1** (commit `c3a140f0a9034c083e3a6fc36ec6d31c9438727f`)

```text
7d5e639589aaf2363ac8c7abd5a7e70b687d00e8cd33972623a4b3178b99dff9
```

**1.0.0** (commit `227f74c119ef767444ad0f0b73cb92f58b96bf60`)

```text
3c42318169bf6b26fccfb76f08c59568c4d5e3bd9cf3cb3a7fcec80b40fb6105
```

**0.4.4-hardened** (commit `e4b4572de7a995be167061f992d3f05e3aff0bc2`)

```text
45e9affd54435c81c65f76dcff1989afdb0e9cc1f3b7bb05a9ae3c564da9fc1b
```

**0.4.3** (commit `54bb08e87304a9ffb9f97c0906e32ee75fe6ba2a`)

```text
66359f1f488222844f30b21a13187513bd71b01df9ad637bc20d58d2091d721b
```

**0.4.2 preview** (commit `dbd4468555f9d063be8d5e4c6c13021f705ff3c6`)

```text
1c70f4508bf18ef88690229e6ac622fa564b7d4160cc237cb50b868a91b2c5c0
```

**0.4.1 preview** (commit `47bcafdf9f573a26d11501adc37cab6c870b2ef6`)

```text
9df7f78625d6b953363aa1b067fd614c7d192d77692f2b8b4d3c9052e99fede5
```

**0.4.0 preview** (commit `d6773be0f008f2910d8804c08db5c8d6be96e3a9`)

```text
61ec791b8e98885cdd0650fd503214267f61e7fd5c50479d5d31094cb406b4fe
```

**0.3.9** (commit `60df2f01589f470135ffa030a430afb2a3e4d61c`)

```text
0b7cbac522ef36c011a9ce30004aee785758933438b6f70f95b02cb1d7274379
```

**0.3.8** (commit `8859dabf31091491ae9466e774437b55c35ce222`)

```text
5630f19ac5e32afb085a6af1fd9d19d59a72ec6e2cf3e4dcfec8320f688c44da
```

**0.3.7** (commit `3f094c29ae72a2d1901be4db7ca8e2300f5553ff`)

```text
e7f5369fbe0efbba72de38dcd2672077dc1132e20444cf1ca9db7a2e95b52a42
```

### Earlier notice-only artifacts (superseded)

The earlier preview files below have identical executable behavior; the current snapshots omit a maintainer-specific attribution comment.

| Version | Original commit | Original SHA-256 |
| --- | --- | --- |
| 0.4.1-preview | `4898601057bae0f09005649d7bf1b5acf5324766` | `2fc94dd65e204c59a626031480446101a18c29f5463471361c75a65e75f2c990` |
| 0.4.2-preview | `dbad108fef4b05fad24c7cbda921659fb82e3a0d` | `636428533a517882d99149a861531a693361ac72680352e90faa7291ae4fc08e` |

### Earlier artifacts (superseded)

The earlier v0.3.8 and v0.3.9 preview files contained the same runtime logic but lacked the updated license notices. Their historical source commits and SHA-256 checksums are retained below for integrity verification, not recommended installation. Prefer the licensed snapshots above.

| Artifact | Source commit | SHA-256 |
| --- | --- | --- |
| 0.3.8 | `14396dfab1931b2d256cd272b9a534cc7f8a640b` | `1311c6c99de1f87701be3fcf5b78767d71f4e84deab1f4ea69d6c7741353fbb5` |
| 0.3.9 preview | `ec1c93cb77d85ea977d0448b5d04d641669f8c6d` | `d2515a90e2604d6bd235e01bfeb3cf0de530dbe5c5ae2c9a2cf3be012fdb5957` |

For redistribution, include the complete [GPL license](LICENSE) and retain copyright and license notices. Starting with this v1.0.0 snapshot, the complete GPLv3 text is embedded in a non-executable comment in the standalone JavaScript. The pinned source commits above contain the full license.

## Verify before installing

Download the exact commit-pinned URL and compare the SHA-256 of the file with the corresponding value above. Do not install if it differs. The checksums identify the exact commit-pinned source files. License-notice revisions change the file hashes, not runtime logic. They are not digital signatures or proof of security. A checksum published alongside the source in the same repository does not independently protect against repository compromise. No signed release is currently provided.

**Windows PowerShell**

```powershell
curl.exe -fL "https://raw.githubusercontent.com/adriantechguy/sunbird-lastfm/c3a140f0a9034c083e3a6fc36ec6d31c9438727f/lastfm-rich-presence.js" -o lastfm-rich-presence.js
(Get-FileHash -Algorithm SHA256 .\lastfm-rich-presence.js).Hash.ToLower()
```

**macOS / Linux**

```sh
curl -fL "https://raw.githubusercontent.com/adriantechguy/sunbird-lastfm/c3a140f0a9034c083e3a6fc36ec6d31c9438727f/lastfm-rich-presence.js" -o lastfm-rich-presence.js
shasum -a 256 lastfm-rich-presence.js
```

Import the verified local file using Sunbird's plugin manager. If using URL installation instead, paste the commit-pinned URL. URL installation does not automatically check the published checksum.

## Rollback

Pause and clear the current plugin, verify its activity is gone, then uninstall it and install the desired pinned snapshot. For rollback from v1.2.2, prefer the previous stable v1.2.1. v0.3.7 has older limitations, including unnecessary Last.fm polling on mobile; prefer v1.0.0 or 0.4.4-hardened as a rollback from v1.0.1, or v0.4.3 as a rollback from v1.0.0, or the pinned v0.4.2, v0.4.1 or v0.4.0 snapshot as a rollback from v0.4.3, or v0.3.9 if the new application causes problems. Clear and uninstall the old plugin before installing another version because the application ID changed.

## Maintainer release checklist

Before publishing another version, review the diff, run the regression suite, verify live behavior and scan for personal data. Record the exact source commit and SHA-256. Use signed commits or tags where practical, enable account 2FA and private vulnerability reporting, and protect the main branch and release tags. A commit pin protects against ordinary subsequent branch changes; it does not replace trust in the initial source, the host, or the repository documentation.
