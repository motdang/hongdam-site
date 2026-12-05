{"title": "The week: Node.js fixes on 9 December, eight-hour GitHub tokens, an R2 bandwidth limit", "title_th": "สรุปสัปดาห์ 30 พฤศจิกายน: Node.js ออกแพตช์ความปลอดภัยวันที่ 9 ธันวาคม โทเค็นของแอป GitHub ใหม่หมดอายุใน 8 ชั่วโมง และ R2 มีเพดานแบนด์วิดท์",
 "date": "2026-12-06", "beat": "week",
 "dek": "Six notes, from a translation model graded by a rival to a rain map six hours behind. Plus five outside items: Node.js security releases, expiring GitHub app tokens, an R2 limit, AI Gateway budgets, Temporal in Workers.",
 "dek_th": "บันทึกหกชิ้น ตั้งแต่โมเดลแปลภาษาที่ให้คู่แข่งช่วยตรวจคะแนน จนถึงแผนที่ฝนที่ช้ากว่าเวลาจริงหกชั่วโมง พร้อมเรื่องจากภายนอกห้าเรื่อง: แพตช์ความปลอดภัยของ Node.js โทเค็นแอป GitHub ที่หมดอายุ เพดานแบนด์วิดท์ของ R2 งบประมาณใน AI Gateway และ Temporal บน Workers",
 "cards": ["vibe", "app-test", "ai-automation", "ai-batch"],
 "sources": [
  {"t": "Wednesday, December 9, 2026 Security Releases · Node.js", "u": "https://nodejs.org/en/blog/vulnerability/december-2026-security-releases"},
  {"t": "New GitHub Apps and OAuth apps require expiring user tokens · GitHub Changelog, 4 December 2026", "u": "https://github.blog/changelog/2026-12-04-require-expiring-user-tokens-for-new-github-apps-and-oauth-apps-ga-ga/"},
  {"t": "R2 default bandwidth limit · Cloudflare changelog, 1 December 2026", "u": "https://developers.cloudflare.com/changelog/post/2026-12-01-r2-bandwidth-limit/"},
  {"t": "Control spend and model access with AI Gateway policies · Cloudflare changelog, 4 December 2026", "u": "https://developers.cloudflare.com/changelog/post/2026-12-04-policies/"},
  {"t": "The Temporal API is now available in Workers · Cloudflare changelog, 1 December 2026", "u": "https://developers.cloudflare.com/changelog/post/2026-12-01-temporal-api/"}
 ],
 "card": {"big": "The week: six notes, five items", "sub": "Node.js fixes 9 Dec · GitHub tokens · R2 limit"}}
---
The Node.js project releases security fixes for the 26.x, 24.x and 22.x lines on or shortly after Wednesday 9 December 2026, with HIGH as the top severity on all three [1]. The announcement names no flaw yet. That leads the five outside items. First, the week's six notes.

## Six notes, 30 November to 5 December

**Monday, models.** [Hy-MT3 translates Thai from a 1.35 GB file; a model it outranks gives half its score](https://hongdam.net/studio/notes/hy-mt3-thai-1-35-gb-judge-it-outranks/): Tencent's new translation models cover 102 languages, Thai, Khmer and Burmese among them, and the smallest fits a laptop. The report that ranks the 30B-A3B model above DeepSeek V4.1 Flash averages two judge models, and one of the judges is DeepSeek V4.1 Flash. We translated a 20-line app string file into Thai on four Workers AI models, ten runs each: every answer that arrived had all its placeholders intact (the `{name}` parts code fills in). DeepSeek V4.1 Flash took a median 3 seconds for US$0.57 per 1,000 files; nine of ten Qwen3.8 27B runs timed out. The note has a 10-line placeholder check.

**Tuesday, last-mile.** [Lovable retires Claude Haiku 4.5 on 2 December: requests that set a temperature fail](https://hongdam.net/studio/notes/lovable-haiku-4-5-retires-2-december-temperature-fails/): Lovable sent its apps' Haiku 4.5 calls to Haiku 5.5 from 07:00 Thailand time on 2 December, while Anthropic still lists Haiku 4.5 as active. Haiku 5.5 turns away a custom temperature, a thinking budget and a prefilled reply, and its thinking counts against the reply cap, so a small cap can return no text. Of seven public apps calling Haiku 4.5 through Lovable's gateway, one sent a temperature, capped replies at 300 tokens and skipped the status check. Lovable's next dates: GPT-5 and its mini and nano on 11 December.

**Wednesday, security.** [ws ping flood: 1.3 GB in eight seconds; ethers and socket.io-client still pin old ws](https://hongdam.net/studio/notes/ws-ping-flood-1-3-gb-in-8-seconds-ethers-socket-io-pinned/): the advisory for `ws`, the WebSocket library most Node.js code uses, appeared on 1 December. In our test a client that sends pings and stops reading took an unpatched server from 53 MB to a median 1,284 MB in eight seconds; 8.23.1 closed the connection within a second. ethers 6.17.0 and socket.io-client still install an older `ws`. One `overrides` block in package.json took our test project from 4 high `npm audit` findings to 0.

**Thursday, automation.** [GitHub's pull_request_target block began at 22:45 UTC: blocked runs, green pull requests](https://hongdam.net/studio/notes/github-pull-request-target-blocked-no-check-on-pr/): in 28 of 47 busy public repositories, every run on this trigger stopped from that minute. In 15 of 16 pull requests we matched, the blocked run left no check at all, and six of the 16 showed green. 37 of 68 blocked workflow files contain no checkout, the step that fetches a stranger's code. The note has the `gh` command that lists blocked runs and an Actions policy that allows the trigger for one file.

**Friday, models.** [When to stop asking a model again: 238 calls instead of 400, and 2 wrong answers passed](https://hongdam.net/studio/notes/vote-stopping-rule-7-calls-certified-wrong-twice/): a 2 December paper gives a stopping rule for asking a model the same question several times. At a 5% error bar, five matching answers never pass and seven do. On 20 word problems with Llama 3.1 8B it used 238 calls where a fixed 20 used 400, settled 15 and passed 2 wrong answers the model gave consistently. On the 5 it left unsettled, single answers were right 29 times of 100. All 55 replies DeepSeek V4.1 Flash gave to the same problems were right.

**Saturday, automation.** [NASA's free rain map runs six hours behind; a missing frame still answers 200](https://hongdam.net/studio/notes/nasa-gibs-rain-six-hours-behind-empty-frames-answer-200/): measured from Chiang Rai, NASA GIBS's newest IMERG rain frame was 6 h 8 min old and the Himawari-9 cloud frame 28 min. A time with no picture returns a transparent PNG with status 200, so a map built from the clock shows a dry sky. Seven days of cloud frames missed 24 of 1,004, one gap 80 minutes long. The fix asks GIBS for its list of times first; the note has it in JavaScript.

## Five items, 1 to 4 December

**2 December: Node.js security releases on 9 December.** New versions of 26.x, 24.x and 22.x come out on or shortly after that Wednesday [1]. The project says end-of-life versions are affected whenever a security release happens [1], and the releases cover only those three lines; a server on Node.js 20 or older gets no fix. The pre-announcement gives no time of day. A pinned Node version in a Dockerfile, `.nvmrc` or a hosting setting needs a change and a redeploy to pick up the fix.

**4 December: new GitHub Apps and OAuth apps get user tokens that expire.** From 5 January 2027, an app registered on GitHub.com or GHE.com can no longer opt out of expiring user access tokens [2]. Those tokens last eight hours, and the app swaps its refresh token for a new one without asking the user to sign in again [2]. Tokens issued before then, and apps registered before then, are unaffected [2]. A tool that saves one GitHub token at sign-in and reuses it for weeks works on an old app and fails after eight hours on a new one, unless its code or login library handles the refresh flow.

**1 December: R2 accounts have a bandwidth limit.** Each Cloudflare account now has a default R2 limit of up to 100 Gbps for uploads and another for downloads, with higher limits for some accounts based on past traffic [3]. The account's limit shows on the R2 Metrics page [3]. Past it, R2 slows requests, and a new request can get 429 Too Many Requests when too many are already running [3]. Code that treats every non-200 from R2 as "file missing" reads a 429 wrong; a retry with a pause fits it. A form asks for a higher limit [3].

**4 December: AI Gateway policies set budgets per person and per team.** Cloudflare's AI Gateway (a proxy between an app and model providers) now takes policies: a monthly budget for a team or an email domain, a cap for each user inside it, and rules that block or allow models by group [4]. Identity comes from Cloudflare Access or from custom metadata the app sends [4]. Caps reset hourly, daily, weekly or monthly on UTC boundaries, which in Thailand is 07:00 [4]. Policies replace spend limits, now deprecated; existing spend-limit rules still run [4]. The dashboard tests a policy against a sample request before it goes live [4].

**1 December: the Temporal API works in Workers.** Temporal is the new JavaScript standard for dates and times: time zone changes, calendar-correct arithmetic, plain dates without a clock [5]. A Worker gets it with a compatibility date of 2026-12-01 or later, or the `temporal` compatibility flag on an older one [5]. Cloudflare's example reads the visitor's time zone from `request.cf.timezone` [5]. Last week's Friday note found a model counting days to 1 January wrong 10 times of 10; in a Worker, this is one line of code:

```js
Temporal.Now.plainDateISO("Asia/Bangkok").until("2027-01-01").days
```

Run on 6 December 2026 with the Temporal polyfill for Node.js, it printed 26. In a Worker it needs no date library in the bundle [5].
