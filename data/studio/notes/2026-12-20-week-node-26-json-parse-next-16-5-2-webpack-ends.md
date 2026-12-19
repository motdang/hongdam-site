{"title": "The week: Node 26.15.1 fixes a JSON.parse flaw, Next.js patch out, webpack ends in 17", "title_th": "สรุปสัปดาห์ 14 ธันวาคม: Node.js 26.15.1 แก้ช่องโหว่ระดับวิกฤตใน JSON.parse แพตช์ Next.js ออกแล้ว และ Next.js 17 จะเลิกรองรับ webpack",
 "date": "2026-12-20", "beat": "week",
 "dek": "Node.js 26.15.1 fixes a critical JSON.parse flaw; GitHub's hosted runners still cache 26.15.0 or older. Plus the Next.js patch at 4% of downloads, webpack's end, Vercel Schedules, GitHub Apps without a stored key, and five notes.",
 "dek_th": "Node.js 26.15.1 แก้ช่องโหว่ระดับวิกฤตใน JSON.parse แต่ runner ของ GitHub ยังแคชรุ่น 26.15.0 หรือเก่ากว่า พร้อมแพตช์ Next.js ที่มียอดดาวน์โหลดเพียง 4% กำหนดเลิก webpack ระบบ Schedules ของ Vercel GitHub App ที่ไม่ต้องเก็บ private key และบันทึกห้าชิ้นของสัปดาห์",
 "cards": ["vibe", "app-test", "web-care", "ai-automation"],
 "sources": [
  {"t": "Node.js 26.15.1 fixes a critical vulnerability in JSON.parse · Node.js", "u": "https://nodejs.org/en/blog/vulnerability/december-2026-json-parse-vulnerability"},
  {"t": "node - Official Image · Docker Hub", "u": "https://hub.docker.com/_/node"},
  {"t": "setup-node advanced usage · actions/setup-node", "u": "https://github.com/actions/setup-node/blob/main/docs/advanced-usage.md"},
  {"t": "Ubuntu 26.04 image readme · actions/runner-images", "u": "https://github.com/actions/runner-images/blob/main/images/ubuntu/Ubuntu2604-Readme.md"},
  {"t": "Ubuntu 24.04 image readme · actions/runner-images", "u": "https://github.com/actions/runner-images/blob/main/images/ubuntu/Ubuntu2404-Readme.md"},
  {"t": "December 2026 Security Release · Next.js", "u": "https://nextjs.org/blog/december-2026-security-release"},
  {"t": "next · npm", "u": "https://www.npmjs.com/package/next"},
  {"t": "Deprecating webpack support as Next.js moves to Turbopack · Next.js", "u": "https://nextjs.org/blog/deprecating-webpack-support-as-nextjs-moves-to-turbopack"},
  {"t": "Vercel Cron Jobs will migrate to Schedules · Vercel changelog", "u": "https://vercel.com/changelog/vercel-cron-jobs-will-migrate-to-schedules"},
  {"t": "GitHub Apps now trust Actions workflows as credentials · GitHub Changelog", "u": "https://github.blog/changelog/2026-12-18-github-apps-now-trust-actions-workflows-as-credentials/"},
  {"t": "Convex Auth v1: Account takeover through verification codes (incomplete fix for GHSA-hmvv-g278-4x95)", "u": "https://github.com/convex/convex-auth/security/advisories/GHSA-jrf4-9rqv-jq54"},
  {"t": "Releases · actions/runner", "u": "https://github.com/actions/runner/releases"}
 ],
 "card": {"big": "The week: five notes, five items", "sub": "Node 26.15.1 · Next.js 16.5.2 · webpack ends"}}
---
Node.js 26.15.1, released Thursday 17 December, fixes a critical flaw in `JSON.parse()`, the function that reads JSON, the format most apps receive their data in [1]. A stranger who can send JSON to an app on Node 26 can crash it, and the Node.js team reproduced an exploit that ran code on the server [1]. Node 24 and 22 are not affected [1]. That leads the five outside items. First, the week's five notes.

## Five notes, 15 to 19 December

**Tuesday, last-mile.** [Supabase skips unchanged redeploys; 66% of functions we read have unpinned packages](https://hongdam.net/studio/notes/supabase-redeploy-skips-updates-66-percent-unpinned/): since 14 December, deploying an edge function again with the same code leaves its old packages in place, security fixes included. Of 442 public functions, 292 import a package without an exact version. The note has a search command for them and the `forceBundle=true` parameter.

**Wednesday, security.** [Convex Auth: npm audit passes 0.0.99, but 0.0.100 fixes two more critical takeovers](https://hongdam.net/studio/notes/convex-auth-0-0-99-audits-clean-two-critical-fixes-missing/): three advisories sat on the project's own page and not in the database `npm audit` reads. On 20 December GitHub's global advisory API still answers 404 for all three [11].

**Thursday, automation.** [lts/* now installs Node 26, which fails on self-hosted runners that lack libatomic](https://hongdam.net/studio/notes/node-26-lts-needs-libatomic-self-hosted-runners-2-339/): Node 25 and 26 load a system library that Node 24 does not. On 20 December GitHub's service still offers runner 2.338.2 for download; 2.339.1 remains the newest release [12]. The same alias matters for this week's lead item, below.

**Friday, models.** [Cohere's open Transcribe 2 Nano hears Thai as Chinese; its own score flags all 8 clips](https://hongdam.net/studio/notes/transcribe-2-nano-hears-thai-as-chinese-a-score-flags-it/): the 450M speech model ran 36 times faster than real time on a 2022 Mac and matched its card on 28 of 28 clips. Thai is not among its 14 languages; it returned Chinese or Vietnamese with no error. A confidence score the model already computes separated every Thai clip from every supported one.

**Saturday, automation.** [44,158 price tags to five AI crawlers: none offered to pay, Bytespider asked again](https://hongdam.net/studio/notes/ai-crawlers-402-price-none-paid-bytespider-retries/): for 14 days motdang.net answered AI training crawlers with 402 Payment Required and a price on one page in ten. GPTBot and ClaudeBot moved on. Bytespider asked again for 46% of the refusals within ten minutes.

## Five items, 15 to 18 December

**17 December: Node.js 26.15.1 fixes memory corruption in JSON.parse.** The flaw, CVE-2026-143945, is in V8, the JavaScript engine inside Node, and affects every 26.x release up to 26.15.0 [1]. A deeply nested, malformed document makes `JSON.parse()` throw its usual error and leave the process running with corrupted memory; wrapping the call in `try/catch` changes nothing [1]. The exploit the team received needed three things: an endpoint that sends the parsed JSON back, the exact Node binary it was written for, and no reverse proxy (a web server such as nginx in front of the app) [1]. Apps outside those conditions can still be crashed [1].

`node --version` shows what runs. We read where a Node 26 comes from on 20 December 2026:

| Source | Node 26 it gives |
| --- | --- |
| Docker `node:26`, `node:lts` | 26.15.1 (same digest as `node:26.15.1`) [2] |
| Docker `node:26-alpine`, `node:26-slim` | 26.15.1 [2] |
| GitHub hosted runner, Ubuntu 26.04 image 20261214.36.1, cached | 26.15.0 [4] |
| GitHub hosted runner, Ubuntu 24.04 image 20261129.29.1, cached | 26.13.1 [5] |

A container image built before 17 December still has the old Node inside it. `docker build --pull` fetches the current base, and `docker run --rm your-image node --version` prints the result.

In GitHub Actions, `setup-node` looks in the runner's cache first and downloads only when nothing there matches; that is its default, `check-latest: false` [3]. By its code, `lts/*` becomes "26", and a cached 26.15.0 matches. We read the lists and the code and did not run a job. This asks for the newest 26.x:

```yaml
- uses: actions/setup-node@v7
  with:
    node-version: 26
    check-latest: true
```

**15 December: the Next.js patch is out, on 16.5.2 and 15.5.31.** It fixes eight flaws, five rated high [6]. In one, a Server Action (a server function a page calls) that redirects twice can pass platform credentials to an attacker's site; in two more, a crafted TIFF or PNG stops Image Optimization [6]. The announcement two weeks earlier counted ten. Two were ways around Proxy, the file once called middleware, and Next.js no longer counts those as vulnerabilities: "Proxy is not an authorization boundary" [6]. An app that checks logins only there has those two still open, and the fix is a check in the page, action or route that reads the data [6].

npm's count for the last week, read 20 December 2026, is 96.2 million downloads of `next` [7]:

```chart
{"title": "next downloads by version, last week", "unit": "%",
 "rows": [["16.4.x", 40.4], ["16.0 to 16.3", 17.1], ["16.5.0 and 16.5.1", 16.2], ["15.5.30 and older 15.5", 14.7], ["14 and older", 5.5], ["16.5.2 and 16.5.3 (patched)", 3.3], ["15.0 to 15.4", 1.6], ["15.5.31 (patched)", 0.7]],
 "note": "npm download counts by version, read 20 December 2026. The patched versions were out for about four of the seven days."}
```

The two patched lines add up to 4.0%. The 16.4 line, the largest, gets no fix; `npm install next@16.5.2` moves it [6].

**16 December: Next.js 17 removes webpack.** Webpack is the bundler, the program that packs an app's files for the browser. Next.js 17, due in early 2027, ships with Turbopack only [8]. Next.js 16 gets security fixes for at least 18 months after 17 ships, through late 2028 [8]. Vercel says 90.4% of Next.js 16 production builds already run on Turbopack, and that more than half of the remaining development sessions have no custom webpack configuration [8]. For those, removing `--webpack` from the scripts in `package.json` on 16.5 is the whole move [8]. A project with a `webpack` function in `next.config.js` has loaders or plugins to map, and a migration guide covers them [8].

**17 December: Vercel Cron Jobs become Schedules.** Existing jobs move automatically after 30 June 2027, and the `crons` list in `vercel.json` goes on working [9]. Schedules add a timezone for each job, a run history, pause, and a run-now button [9]. One difference for anyone moving early: a schedule sends POST where a cron job sends GET, so a route that only handles GET needs `"requestMethod": "GET"` in its entry [9]. On the Hobby plan, runs past 5,000 a month are skipped for the rest of the billing period [9].

**18 December: a GitHub App can trust a workflow, with no private key stored.** A workflow that acts as a GitHub App, to push to another repository for example, has needed the app's private key saved as a secret. In public preview, the workflow's own identity token is exchanged for a short-lived app token [10]. It takes `actions/create-github-app-token` v3.5.0 or later with the `client-id` and no `private-key`, the `id-token: write` permission, and a policy on the app naming one repository, workflow file and branch; an app can have ten policies [10]. The preview covers private apps installed on the organisation that owns them [10].
