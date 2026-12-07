{"title": "Next.js patches ten flaws on 15 December, on 16.5 only; 3.2% of downloads are on 16.5", "title_th": "Next.js จะออกแพตช์ความปลอดภัย 10 จุดวันที่ 15 ธันวาคม เฉพาะสาย 16.5 แต่ยอดดาวน์โหลดสัปดาห์ที่แล้วอยู่บน 16.5 แค่ 3.2%", "date": "2026-12-08", "beat": "last-mile",
 "dek": "Eight high-severity Next.js fixes land on 15 December, on the 16.5.x line. Last week half of all Next.js downloads were 16.4. The move to 16.5 built clean in our test; doing it this week leaves the patch day as one small bump.",
 "dek_th": "วันที่ 15 ธันวาคม Next.js จะแก้ช่องโหว่ระดับสูง 8 จุด โดยออกบนสาย 16.5.x เท่านั้น สัปดาห์ที่แล้วครึ่งหนึ่งของยอดดาวน์โหลดยังเป็น 16.4 เราลองอัปเกรดเป็น 16.5 แล้ว build ผ่านโดยไม่ต้องแก้อะไร ถ้าย้ายสัปดาห์นี้ วันออกแพตช์จะเหลือแค่ขยับเลขเวอร์ชันนิดเดียว",
 "cards": ["vibe", "web-care", "app-test"],
 "card": {"big": "Next.js patch day: 15 December", "sub": "On 16.5 only. Half of downloads are 16.4"},
 "sources": [
  {"t": "Upcoming Next.js December Security Release | Next.js", "u": "https://nextjs.org/blog/upcoming-nextjs-security-release-december-2026"},
  {"t": "Next.js 16.5 | Next.js", "u": "https://nextjs.org/blog/next-16-5"},
  {"t": "November 2026 Security Release | Next.js", "u": "https://nextjs.org/blog/november-2026-security-release"},
  {"t": "Support Policy | Next.js", "u": "https://nextjs.org/support-policy"},
  {"t": "npm download counts by version: next, last week", "u": "https://api.npmjs.org/versions/next/last-week"},
  {"t": "npm registry: next", "u": "https://registry.npmjs.org/next"},
  {"t": "Finish an app an AI tool wrote · Hongdam", "u": "https://hongdam.net/web/vibe/"}
 ]}
---
Next.js, the React framework many AI app builders write in, ships a security release on Tuesday 15 December 2026: eight high, one medium and one low severity flaw in Next.js, plus one medium flaw in Vercel's Next.js integration [1]. The notice, published 1 December, says the fix comes on the 16.5.x line [1]. In the last seven days, 3.2% of Next.js downloads were 16.5.

## The patch lands on a version almost nobody runs yet

Next.js 16.5.0 came out on 2 December [2], and 16.5.1 on 7 December [6]. A week is not long. We counted npm's downloads by version for the last seven days, read 8 December 2026 [5]: 100,667,439 downloads in all.

```chart
{"title": "Next.js downloads last week, by version line", "unit": "%", "lower_is_better": false,
 "rows": [["16.4", 49.7], ["15", 18.9], ["16.0 to 16.3", 18.6], ["14", 7.3], ["16.5", 3.2], ["13 and older", 1.8], ["Canary and other previews", 0.5]],
 "note": "npm's per-version download counts for next, last 7 days, read 8 December 2026. Downloads include CI runs and caches, so they track installs, not live sites."}
```

16.4.6 alone, the last 16.4 release, took 31.3 million downloads (31.1%). A download is not a running website: build servers reinstall on every deploy, so busy projects count many times. The shape still says most projects building this week sit one minor version below the line that gets the patch.

## Two weeks of notice, for a minor upgrade

A minor version (16.4 to 16.5) is a step inside one major version. The notice gives two weeks instead of one because teams need time to test the minor upgrade [1]. The 16.5 post lists no breaking changes; one flag from 16.4, `turbopackGc`, is now on by default [2]. Node.js and React requirements are the same in both: Node 20.9.0 or newer, React 18.2 or 19 [6].

We tested the move on 8 December 2026: a fresh app from `create-next-app@16.4.6` (React 19.3.0), built, then upgraded:

```bash
npm install next@16.5.1 eslint-config-next@16.5.1
npm run build
```

The build passed with no warnings, one run. A fresh app is the easy case; an app with its own middleware, image settings or caching has more to test, which is the reason for doing it now and not on the 15th.

## An exact pin stops `npm update`

`create-next-app@16.4.6` wrote `"next": "16.4.6"` into package.json, with no `^` in front. With an exact pin, `npm update` leaves Next.js where it is, and so does a host that reinstalls on deploy. The version has to be changed by hand, with the command above or the one in the 16.5 post [2]. Writing `npm install next@16.5.1` saves it as `^16.5.1`, which lets a later `npm update` pick up 16.5.2.

To see what an app runs:

```bash
npm ls next
```

## Version 15 and 14 are a different question

The support policy lists 15.x as Maintenance LTS (long-term support that gets only critical and security fixes), with security releases through 31 January 2027 [4]. In November, Next.js patched both lines at once: 16.4.5 and 15.5.29 [3]. The December notice names only 16.5.x and says nothing about 15.x [1]. Whether a 15.5.30 ships on 15 December is unknown until the advisories come out. The notice says those advisories, with affected versions, arrive with the release [1].

Version 14 is on the unsupported list [4] and took 7.3% of last week's downloads [5]. It gets no patch.

| Line in package.json | Share of downloads | Patch on 15 December |
|---|---|---|
| 16.5 | 3.2% | yes [1] |
| 16.0 to 16.4 | 68.3% | after a move to 16.5 [1] |
| 15 | 18.9% | unknown; security support runs to 31 January 2027 [4] |
| 14 and older | 9.1% | no; unsupported [4] |

The notice gives a date and no hour [1]. It does not say whether apps hosted on Vercel get any shield before they upgrade, so that is unknown too.

## This week

1. `npm ls next` in each project.
2. On 16.0 to 16.4: move to 16.5.1 now, build, click through the app, deploy.
3. On 15: watch for the 15 December advisories; plan the move to 16 before January ends.
4. On 14: the move to 16 crosses two major versions; plan it as a project.
5. On 15 December: install the patched 16.5 release, build, deploy.

Moving an AI-written app across Next.js versions, and testing what the move breaks, is part of the last-mile work we sell [7].
