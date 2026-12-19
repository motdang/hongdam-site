{"title": "44,158 price tags to five AI crawlers: none offered to pay, Bytespider asked again", "title_th": "ส่ง 402 พร้อมราคาให้บอท AI ห้าตัว 44,158 ครั้ง: ไม่มีตัวไหนเสนอจ่าย ส่วน Bytespider ขอหน้าเดิมซ้ำ", "date": "2026-12-19", "beat": "automation",
 "dek": "For 14 days motdang.net answered AI training crawlers with 402 Payment Required and a price on one page in ten. No crawler sent a price back. GPTBot and ClaudeBot moved on. Bytespider asked again for 46% of the refusals.",
 "dek_th": "ตลอด 14 วัน motdang.net ตอบบอทเก็บข้อมูลฝึกโมเดลด้วย 402 Payment Required พร้อมราคา ในหนึ่งหน้าจากทุกสิบหน้า ไม่มีบอทตัวไหนส่งราคากลับมา GPTBot กับ ClaudeBot ไปหน้าอื่นต่อ ส่วน Bytespider ขอหน้าเดิมซ้ำถึง 46% ของครั้งที่ถูกปฏิเสธ",
 "cards": ["crawl-pay", "traffic", "web-care"],
 "card": {"big": "44,158 price tags, no offers", "sub": "What five AI crawlers did with a 402"},
 "sources": [
  {"t": "Voight-Kampff data · motdang.net", "u": "https://motdang.net/voight-kampff/data/"},
  {"t": "Voight-Kampff data README · motdang.net", "u": "https://motdang.net/voight-kampff/data/README.txt"},
  {"t": "publish/crawlpay.js · motdang/mot-dang", "u": "https://github.com/motdang/mot-dang/blob/main/publish/crawlpay.js"},
  {"t": "publish/wrangler.toml · motdang/mot-dang", "u": "https://github.com/motdang/mot-dang/blob/main/publish/wrangler.toml"},
  {"t": "Crawl pages · Cloudflare AI Crawl Control docs", "u": "https://developers.cloudflare.com/ai-crawl-control/features/pay-per-crawl/use-pay-per-crawl-as-ai-owner/crawl-pages/"},
  {"t": "What is Pay Per Crawl? · Cloudflare AI Crawl Control docs", "u": "https://developers.cloudflare.com/ai-crawl-control/features/pay-per-crawl/what-is-pay-per-crawl/"},
  {"t": "Verify your AI crawler · Cloudflare AI Crawl Control docs", "u": "https://developers.cloudflare.com/ai-crawl-control/features/pay-per-crawl/use-pay-per-crawl-as-ai-owner/verify-ai-crawler/"},
  {"t": "RFC 9110: HTTP Semantics", "u": "https://www.rfc-editor.org/rfc/rfc9110.html#name-402-payment-required"}
 ]}
---
From 4 to 18 October 2026, motdang.net answered AI training crawlers (programs that copy web pages to train language models) with status 402 Payment Required on one page in ten. Half of those answers carried a price of US$0.001 a request, half US$0.05 [3][4]. The site sent 44,158 of them to five crawlers. No crawler answered with a price. Two took the refusal and went on to other pages. Two asked for the same page again.

The counts come from the site's public bot log, one row for each request [1]. Measured today, 19 December 2026, with DuckDB over the daily files. Counts are weighted, because the log stores one row in N when the site is busy [2]. Crawlers are named by their user agent, the line in which a program names itself.

## Five crawlers met the price; none sent one back

The HTTP standard lists status 402 and calls it "reserved for future use" [8]. Cloudflare's pay per crawl gives it a job: the site answers 402 with a `crawler-price` header, and a crawler willing to pay repeats the request with `crawler-exact-price` or `crawler-max-price` [5]. The test copied that answer. A hash of the page's path (a number computed from its text) decided whether it was in the asked tenth, so the same pages were asked on each visit [3].

| Crawler | Requests, 4 to 18 October | Answered 402 | Price headers sent |
|---|---|---|---|
| meta-externalagent | 845,347 | 25,727 | 0 |
| GPTBot | 93,123 | 8,309 | 0 |
| Bytespider | 92,268 | 5,829 | 0 |
| ClaudeBot | 49,602 | 3,690 | 0 |
| Amazonbot | 6,329 | 603 | 0 |

Ten more names were on the test's list [3]. One of them, CCBot, made 21 requests in the two weeks and none landed on an asked page. At the two prices, the 44,158 answers add up to about US$1,125, nearly all of it from the US$0.05 half.

The site writes an extra log row for a request that carries a payment header or a `Signature-Agent` header, the mark of a crawler that signs its requests with a published key [3]. From 4 October to 18 December these files count 1,039,380 such requests, most of them from Exa's and Ahrefs's crawlers. None of the five crawlers above signed one. That matters for payment: pay per crawl accepts a price only inside a signed request [5].

## GPTBot and ClaudeBot took the 402 and left; Bytespider retried 46% within ten minutes

To compare like with like we used the site's place pages, tens of thousands of addresses that a crawler asks for about once each. In the two weeks before the test, the pages that would later be asked and the other nine tenths got the same treatment from each crawler. During the test they did not:

| Crawler | Asked pages | Log rows per asked page | Per other page | Asked again within 10 minutes: asked pages | Other pages |
|---|---|---|---|---|---|
| GPTBot | 2,171 | 1.00 | 1.00 | 0.05% | 0.01% |
| ClaudeBot | 369 | 1.01 | 1.03 | 0.3% | 1.7% |
| meta-externalagent | 2,059 | 1.42 | 1.09 | 1.0% | 0.7% |
| Bytespider | 907 | 2.18 | 1.04 | 46.0% | 2.8% |

```chart
{"title": "Share of 402 answers followed by a new request for the same page within 10 minutes", "unit": "%",
 "rows": [["Bytespider", 46.0], ["meta-externalagent", 1.0], ["ClaudeBot", 0.3], ["GPTBot", 0.05]],
 "note": "Place pages, 4 to 18 October 2026, measured 19 December 2026 on stored log rows. The log stores one row in N when busy, so a repeat can go unseen; that holds for asked pages and other pages alike."}
```

Bytespider's second request came a median of 131 seconds after the 402. Meta's crawler waited longer: 25.8% of its refusals were followed by a new request within a day, against 6.7% on other pages, at a median of 3 hours 10 minutes. One page got 90 requests.

The two prices made no visible difference. Each crawler's refusals split almost evenly between the US$0.001 pages and the US$0.05 pages, as the hash would split them.

## Four weeks after the test, Bytespider had come back for 44% of the refused pages

The 402 stopped on 18 October [4]. In the 28 days after:

| Crawler | Refused pages it asked for again | Other pages it asked for again |
|---|---|---|
| Bytespider | 398 of 907 | 210 of 6,486 |
| meta-externalagent | 16 of 2,059 | 4 of 17,495 |
| ClaudeBot | 0 of 369 | 16 of 3,536 |
| GPTBot | 0 of 2,171 | 0 of 19,657 |

Bytespider treats a 402 as a page to try later. GPTBot and ClaudeBot treat it like any page they have already visited.

Meta's crawler changed in another way. It made about 173,000 requests a day in the week of 21 September and about 3,000 a day in the week of 12 October, the second week of the test, and its weekly average has stayed under 4,000 a day since. The log does not say why. The other four went on crawling: GPTBot averaged 73,000 requests a day in the two weeks after the test.

## A second test, asking for work, got the same split

From 25 November to 9 December the 402 went out on one page in twenty and asked for a small task in place of money, with a key for each task done [3][4]. Four requests carried a key, all in the two seconds when the test switched on, from Thailand; we read those as the test's own check. On place pages:

| Crawler | Asked pages | Asked again within 10 minutes: asked pages | Other pages |
|---|---|---|---|
| GPTBot | 416 | 0% | 0% |
| ClaudeBot | 387 | 3.7% | 5.0% |
| Bytespider | 445 | 44.7% | 0.2% |
| meta-externalagent | 133 | 40.8% | 0.3% |

Meta's crawler retried sooner this time. GPTBot again made one request for each refused page.

## What a site owner can take from this

- A 402 with a price header collects nothing by itself. In Cloudflare's design the crawler signs its request, registers as a verified bot and connects a Stripe account, and Cloudflare bills it as merchant of record, the seller on the invoice [5][6][7]. Read today, pay per crawl is in closed beta [6].
- For GPTBot and ClaudeBot a 402 works as a quiet "no" for that page. It costs one small response and they do not repeat it.
- For Bytespider a 402 doubles the requests for the page. Send it before the database or any other costly work runs, with `cache-control: no-store` so a cache does not save the refusal.
- A price test needs its own log. Record the two payment headers and `Signature-Agent` for a few weeks first; the count of crawlers that sign is the count that could pay.

This Worker (a small program that runs in front of a site on Cloudflare) does both jobs: it logs offers and signatures, and it asks five crawlers on one path in ten. It is a short version of the test's own code [3]. Run today under Node.js 24 with 1,000 paths: 99 answered 402 to a GPTBot user agent, none to a browser's, and robots.txt stayed open.

```js
const ASKED = ["GPTBot", "ClaudeBot", "Bytespider", "meta-externalagent", "Amazonbot"];
const OFFERS = ["crawler-exact-price", "crawler-max-price"];

function inSlice(path) {              // one path in ten, the same ones each day
  let h = 0x811c9dc5;
  for (let i = 0; i < path.length; i++) h = Math.imul(h ^ path.charCodeAt(i), 0x01000193) >>> 0;
  return h % 10 === 0;
}

export default {
  async fetch(request) {
    const h = request.headers, path = new URL(request.url).pathname;
    const bot = ASKED.find((n) => (h.get("user-agent") || "").includes(n)) || "";
    const offer = OFFERS.map((k) => h.get(k) && `${k}=${h.get(k)}`).find(Boolean) || "";
    const signer = h.get("signature-agent") || "";
    if (offer || signer) console.log(JSON.stringify({ bot, offer, signer, path }));
    if (bot && request.method === "GET" && inSlice(path) && !/^\/(robots\.txt|sitemap.*\.xml)$/.test(path)) {
      console.log(JSON.stringify({ bot, asked: path }));
      return new Response("402 Payment Required\n", {
        status: 402, headers: { "crawler-price": "USD 0.01", "cache-control": "no-store" } });
    }
    return fetch(request);
  },
};
```
