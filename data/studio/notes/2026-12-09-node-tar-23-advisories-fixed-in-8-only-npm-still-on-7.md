{"title": "node-tar: 23 advisories in a week, fixed in tar 8 only; npm and node-gyp install tar 7", "title_th": "node-tar ประกาศช่องโหว่ 23 รายการในสัปดาห์เดียว แก้แล้วเฉพาะ tar 8 แต่ npm และ node-gyp ยังติดตั้ง tar 7", "date": "2026-12-09", "beat": "security",
 "dek": "GitHub published 23 node-tar advisories from 1 to 7 December; 21 are fixed only in tar 8, which needs Node.js 22. We reproduced a symlink escape on tar 7.5.24. 68% of last week's tar downloads were version 7.", "dek_th": "GitHub ประกาศช่องโหว่ของ node-tar 23 รายการระหว่าง 1 ถึง 7 ธันวาคม 21 รายการแก้แล้วเฉพาะใน tar 8 ซึ่งต้องใช้ Node.js 22 ขึ้นไป เราทดลองแล้ว ลิงก์หลุดออกนอกโฟลเดอร์ได้จริงบน tar 7.5.24 และยอดดาวน์โหลด tar สัปดาห์ที่แล้ว 68% ยังเป็นรุ่น 7",
 "cards": ["app-test", "vibe", "web-care"],
 "sources": [
  {"t": "node-tar: SymbolicLink extraction escapes the extraction directory on non-Windows hosts · GHSA-hqgx-p3r3-2cfg", "u": "https://github.com/advisories/GHSA-hqgx-p3r3-2cfg"},
  {"t": "GitHub Advisory Database: npm advisories for tar", "u": "https://github.com/advisories?query=ecosystem%3Anpm+tar"},
  {"t": "node-tar CHANGELOG.md", "u": "https://github.com/isaacs/node-tar/blob/main/CHANGELOG.md"},
  {"t": "node-tar README: Migration from version 7", "u": "https://github.com/isaacs/node-tar#migration-from-version-7"},
  {"t": "GHSA-p96f-8xj2-g85p (CVE-2026-140237) backport to 7.x ? · Issue #482 · isaacs/node-tar", "u": "https://github.com/isaacs/node-tar/issues/482"},
  {"t": "Requesting CVE fixes in v7 · Issue #489 · isaacs/node-tar", "u": "https://github.com/isaacs/node-tar/issues/489"},
  {"t": "tar - npm", "u": "https://www.npmjs.com/package/tar"},
  {"t": "npm - npm", "u": "https://www.npmjs.com/package/npm"},
  {"t": "node-gyp - npm", "u": "https://www.npmjs.com/package/node-gyp"},
  {"t": "package.json | npm Docs: overrides", "u": "https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides"}
 ],
 "card": {"big": "node-tar: 23 flaws, fixed in 8 only", "sub": "npm and node-gyp still install tar 7; an override breaks node-gyp"}}
---
Between 1 and 7 December GitHub published 23 advisories for `tar`, the npm package that reads and writes tar archives (the `.tar` and `.tgz` files that npm packages, backups and theme bundles travel in) [2]. Twenty-two are rated high. Twenty-one are fixed in tar 8.0.0, one in 8.0.2, and one in 7.5.24, the last release of version 7 [2][7]. Tar 8 runs on Node.js 22 or later only [3].

The maintainer is not backporting the rest. Asked on 2 December about a fix for 7.x, he answered "Free support for past versions is discontinued" and explained that version 8 rewrote the internals, so a backport would be a new fix [5]. On 8 December he repeated there is no plan for v7 fixes [6].

## The symlink escape works on the newest tar 7

One of the 23, GHSA-hqgx-p3r3-2cfg, lets an archive create a symbolic link (a file that points to another path) that points outside the folder it is extracted into [1]. The check that counts `..` steps treats a backslash as a folder separator; Linux and macOS treat it as an ordinary character in a name. A name like `A\B\C` counts as three folders to the check and one to the system, so three `..` steps pass the check and climb out.

We built a two-entry archive (a folder named `A\B\C` and a link through it) and extracted it with default options on Node.js 24.7.0, on 9 December 2026:

| Version | Result |
| --- | --- |
| tar 7.5.24 | link created; reading it returned the contents of a file two folders above the extraction folder |
| tar 8.1.5 | link refused with a `TAR_ENTRY_ERROR` warning |

An app that later reads or serves files from that folder then reads a file of the attacker's choosing; the advisory classes it as arbitrary file read [1].

## Who still installs tar 7

npm's count by version for the last week, read 9 December 2026, is 152,948,220 tar downloads [7]:

```chart
{"title": "tar downloads by major version, last week", "unit": "%", "rows": [["tar 7", 67.8], ["tar 6", 22.9], ["tar 8", 5.7], ["tar 4", 2.3], ["tar 2", 1.1]], "note": "npm download counts by version, read 9 December 2026. Versions 0, 1, 3 and 5 together under 0.1%."}
```

The single most downloaded version was 7.5.22, with 36.4 million. The latest releases of the packages most builders have on disk, read from the npm registry the same morning [8][9]:

| Package | Latest | Its tar range |
| --- | --- | --- |
| npm (the installer itself) | 12.2.3 | ^7.5.22 |
| node-gyp (builds native add-ons) | 13.1.0 | ^7.5.7 |
| sqlite3 | 6.0.1 | ^7.5.10 |
| @mapbox/node-pre-gyp | 2.0.3 | ^7.4.0 |
| app-builder-lib (electron-builder) | 26.18.0 | ^7.5.7 |

Each range stops below 8, so a fresh install today gets 7.5.24.

## Forcing tar 8 breaks node-gyp

npm's `overrides` field replaces a dependency's dependency with a version you name [10]. We set `"overrides": {"tar": "8.1.5"}` and ran `node-gyp install`, which downloads and extracts the Node.js headers. With tar 7.5.24 it finished. With tar 8.1.5 it stopped at once:

```
gyp ERR! stack TypeError: extract needs input or file
```

node-gyp pipes a download into `tar.extract()` as a Node.js stream. Tar 8 removed streams and callbacks: `extract()` takes an `input` (a web stream, bytes, a Blob or an iterable of chunks) or a `file`, and returns a promise [3][4]. Any package written for tar 7 that pipes into it breaks the same way, so an override is a test, not a fix.

## What to do

The risk sits where tar 7 opens an archive somebody else made: an upload form, an imported backup, a plugin or theme file, a model or dataset bundle. Tools that extract their own vendor's downloads are a different case.

1. Find who brings tar in: `npm ls tar --all`.
2. Find your own calls: search your code for `tar.x(`, `tar.extract(`, `.pipe(tar`.
3. On Node.js 22 or later, move your own direct dependency to tar 8. A piped extract becomes one call:

```js
import { extract } from 'tar'

// tar 7: req.pipe(tar.x({ cwd: dir }))
await extract({ input: req, cwd: dir })   // a Node.js Readable is an iterable of chunks
```

4. Stuck on tar 7 for now (Node.js 18 or 20, or a dependency you do not control): refuse link entries in the files you extract. On tar 7.5.24 this filter stopped our test archive; the folder was created, the link was not:

```js
tar.x({ file, cwd: dir,
  filter: (path, entry) => entry.type !== 'SymbolicLink' && entry.type !== 'Link' })
```

The filter does nothing for the memory and CPU advisories in the same batch: several describe a small archive that exhausts memory or hangs extraction [2]. For uploads on tar 7, a size limit on the upload and a time limit on the job are the remaining levers until the dependency moves to 8.
