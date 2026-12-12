{"title": "The week: orjson flaws with no patch, Node.js fixes out, Vercel 2FA by 20 January", "title_th": "สรุปสัปดาห์ 7 ธันวาคม: ช่องโหว่ orjson ที่ยังไม่มีแพตช์ Node.js ออกตัวแก้แล้ว และ Vercel บังคับ 2FA ภายใน 20 มกราคม",
 "date": "2026-12-13", "beat": "week",
 "dek": "One unrelated key made orjson answer {'admin': True} in our test, and there is no fixed release. Plus Node.js fixes, Vercel's 2FA deadline, a 23% rise in R2 storage, PostgreSQL's new patch dates, and the week's six notes.",
 "dek_th": "ในการทดสอบของเรา คีย์ที่ไม่เกี่ยวข้องตัวเดียวทำให้ orjson ตอบว่า {'admin': True} และยังไม่มีรุ่นที่แก้แล้ว พร้อมแพตช์ Node.js กำหนดเปิด 2FA ของ Vercel ค่าเก็บข้อมูล R2 ที่ขึ้น 23% รอบแพตช์ใหม่ของ PostgreSQL และบันทึกหกชิ้นของสัปดาห์",
 "cards": ["vibe", "app-test", "web-care", "ai-automation"],
 "sources": [
  {"t": "Unpatched critical vulnerabilities in orjson · The Trail of Bits Blog, 10 December 2026", "u": "https://blog.trailofbits.com/2026/12/10/unpatched-critical-vulnerabilities-in-orjson/"},
  {"t": "orjson · PyPI", "u": "https://pypi.org/project/orjson/"},
  {"t": "Wednesday, December 9, 2026 Security Releases · Node.js", "u": "https://nodejs.org/en/blog/vulnerability/december-2026-security-releases"},
  {"t": "Two-factor authentication required for all Vercel accounts by January 20, 2027 · Vercel changelog", "u": "https://vercel.com/changelog/two-factor-authentication-required-for-all-vercel-accounts-by-january-20-2027"},
  {"t": "Two-factor Authentication · Vercel docs", "u": "https://vercel.com/docs/two-factor-authentication"},
  {"t": "Updates to R2 pricing in 2027 · Cloudflare changelog, 8 December 2026", "u": "https://developers.cloudflare.com/changelog/post/2026-12-08-r2-pricing-update/"},
  {"t": "Pricing · Cloudflare R2 docs", "u": "https://developers.cloudflare.com/r2/pricing/"},
  {"t": "Changes to the PostgreSQL Minor Release Schedule · PostgreSQL, 11 December 2026", "u": "https://www.postgresql.org/about/news/changes-to-the-postgresql-minor-release-schedule-3482/"},
  {"t": "Versioning Policy · PostgreSQL", "u": "https://www.postgresql.org/support/versioning/"},
  {"t": "node-gyp · npm", "u": "https://www.npmjs.com/package/node-gyp"},
  {"t": "npm · npm", "u": "https://www.npmjs.com/package/npm"}
 ],
 "card": {"big": "The week: six notes, five items", "sub": "orjson, no patch · Node.js fixes · Vercel 2FA"}}
---
Security researchers published serious flaws in orjson, a fast JSON reader and writer for Python, and no release fixes them [1][2]. Trail of Bits puts it at about eight million downloads a day, with some 17,000 packages depending on it indirectly, so an app can run it without naming it [1]. That leads the five outside items. First, the week's six notes.

## Six notes, 7 to 12 December

**Monday, models.** [Qwen4-35B-A3B is 57B parameters; 11.5 GB of its 4-bit file can stay on disk](https://hongdam.net/studio/notes/qwen4-35b-a3b-is-57b-on-disk-ngram-table-11-gb/): Alibaba's new open model carries a 20-billion-parameter lookup table its name leaves out. We read the file headers: the 4-bit download is 33 to 35 GB, and llama.cpp reads the table from disk when it needs it. The memory to plan for is 21 to 24 GB plus the context cache.

**Tuesday, last-mile.** [Next.js patches ten flaws on 15 December, on 16.5 only; 3.2% of downloads are on 16.5](https://hongdam.net/studio/notes/next-js-15-december-patch-16-5-only-3-percent-on-it/): half of the week's downloads were 16.4, one step below the line that gets the fix. A fresh 16.4.6 app moved to 16.5.1 and built with no warnings. `create-next-app` pins the exact version, so `npm update` leaves it where it is. The patch is due this Tuesday.

**Wednesday, security.** [node-tar: 23 advisories in a week, fixed in tar 8 only; npm and node-gyp install tar 7](https://hongdam.net/studio/notes/node-tar-23-advisories-fixed-in-8-only-npm-still-on-7/): on tar 7.5.24, an archive with a backslash in a folder name created a link that read a file outside the extraction folder. Tar 8 refused it. That day's node-gyp, 13.1.0, broke when forced onto tar 8. Since then node-gyp 13.2.0 has moved to tar 8 [10]; npm 12.2.3 still asks for tar 7 [11], both read 13 December.

**Thursday, automation.** [n8n's latest Docker tag now pulls 3.5.5: one way, and with no migration report](https://hongdam.net/studio/notes/n8n-latest-pulls-3-5-5-one-way-pin-n8n-2/): a self-hosted n8n 2.x with no version in its Compose file jumps to 3.x on its next pull. Going back takes a backup from before it. The report listing which workflows break shows on 2.x and is gone from 3.5.0. `n8nio/n8n:2` stays on the 2.x line.

**Friday, models.** [Thai takes 0.96 to 1.52 times English tokens, not 2.6; Qwen 3.8 still bills 38% more](https://hongdam.net/studio/notes/thai-tokens-0-96-to-1-52-times-english-qwen-bills-38-more/): 480 answers from four Workers AI models, on 20 word problems in both languages. The bill followed the length of the answer, hidden thinking included: a Thai question cost 12% less than English on Gemma 4, 9% more on DeepSeek V4.1 Flash, 38% more on Qwen 3.8.

**Saturday, security.** [One scraper came from 5,727 networks; 20 an hour per network would have stopped 1.1%](https://hongdam.net/studio/notes/one-scraper-5727-networks-20-an-hour-stops-1-percent/): it asked motdang.net for one page 35,725 times and said it was Chrome. Every request shared one TLS fingerprint (a hash of how a program opens a secure connection) and lacked `Sec-Fetch-Mode`, a header Chrome sends. The note has a short check for that header, and the two tools that get past it.

## Five items, 8 to 11 December

**10 December: orjson has no fixed release.** Trail of Bits and OpenAI each found flaws and ran code of their own through them; repeated contact with the maintainer since August brought no fix [1]. Versions from 3.10.6 to the latest, 3.13.0, are affected, and older ones may be [1]. One flaw mixes up key names: orjson remembers keys by a hash (a number computed from the text) and does not compare the text itself [2]. We ran the published example on 13 December 2026, Python 3.13, three runs each. After reading `{"admin":false}`, each library read `{"group:tkim2bobgfja6gmln7n":true}`:

| Library | Answer |
| --- | --- |
| orjson 3.13.0 | `{'admin': True}` |
| Python's own `json` | `{'group:tkim2bobgfja6gmln7n': True}` |
| jiter 0.19.0 | `{'group:tkim2bobgfja6gmln7n': True}` |
| meteorjson 3.13.0 | `{'group:tkim2bobgfja6gmln7n': True}` |

Trail of Bits recommends `json` or jiter, with meteorjson, its temporary fork, as the stopgap until 31 May 2027 [1]. To see whether a project has orjson, and which package brought it:

```bash
python3 -m pip show orjson | grep -E "Version|Required-by"
```

**9 December: the Node.js fixes are out.** Versions 26.15.0, 24.24.0 and 22.24.0 fix four high-severity flaws [3]. One concerns an app that accepts a public key from a stranger: a key marked as encrypted makes Node stop and wait for a password, freezing the whole process [3]. We fed such a key to Node 24.23.0 in a terminal: three runs of three printed `Enter PEM pass phrase:` and were still stuck when we ended them at 10 seconds. Node 24.24.0 returned an error at once, three of three. Node's notice says a process started with an idle input pipe hangs too [3]; on our Mac, 24.23.0 returned an error in that setup. Another of the four lets a visitor crash a server that sends files with HTTP/2's `respondWithFD()` [3]. `node -v` shows the version; the fix needs a redeploy where a Dockerfile or host setting pins it.

**11 December: Vercel requires two-factor authentication by 20 January 2027.** Each account needs an authenticator app, the kind that shows a six-digit code [4]. A passkey alone does not meet the rule [5]. The requirement arrives in stages before the deadline, Enterprise teams first, and an account without the app then loses the dashboard, the command line and the API until it is set up [4]. The API part reaches automation: Vercel asks teams to find accounts whose personal tokens run deploy scripts and set up the app on those too [4]. A shared "deploy" login that nobody opens is the one to look for.

**8 December: R2 storage goes up 23%.** Cloudflare's file storage moves from US$0.015 to US$0.0185 per GB-month in the Standard class [6]. Subscriptions started on or after 1 January 2027 pay it from the first day; existing pay-as-you-go ones from 15 March 2027 [6]. Downloads stay free, and request prices and Infrequent Access storage (US$0.01, plus US$0.01 per GB read) do not change [6]. With the first 10 GB free [7], 1,000 GB goes from US$14.85 to US$18.32 a month.

**11 December: PostgreSQL patches every two months.** From February 2027 the database's minor releases, the ones with bug and security fixes, come on the second Thursday of even-numbered months: 11 February, 8 April, 10 June, 12 August, 14 October and 9 December [8]. The project says it fixed more security flaws in the past six months than in the ten years before [8]. A minor update needs a restart and no data export [9]. Version 14 left support on 12 November 2026 [9], so these dates bring it nothing. On a server you run yourself, that is six short restarts to put in the calendar.
