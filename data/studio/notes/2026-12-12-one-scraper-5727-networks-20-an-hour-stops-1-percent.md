{"title": "One scraper came from 5,727 networks; 20 an hour per network would have stopped 1.1%", "title_th": "สเครปเปอร์ตัวเดียวมาจาก 5,727 เครือข่าย จำกัดเครือข่ายละ 20 ครั้งต่อชั่วโมงก็กันได้แค่ 1.1%", "date": "2026-12-12", "beat": "security",
 "dek": "It asked for one page 35,725 times, said it was Chrome, and most networks sent one request or two. Every request had the same TLS fingerprint and lacked a header Chrome sends. An eight-line check, and the two tools that pass it.",
 "dek_th": "มันขอหน้าเดียว 35,725 ครั้งโดยบอกว่าเป็น Chrome และเครือข่ายส่วนใหญ่ส่งมาแค่หนึ่งหรือสองครั้ง แต่ทุกคำขอมีลายนิ้วมือ TLS เดียวกัน และขาดเฮดเดอร์ที่ Chrome ส่งมาด้วย พร้อมโค้ดตรวจ 8 บรรทัด และเครื่องมือสองตัวที่ผ่านการตรวจนี้ไปได้",
 "cards": ["traffic", "crawl-pay", "web-care"],
 "card": {"big": "One scraper, 5,727 networks", "sub": "A limit per network stops 1.1% of it"},
 "sources": [
  {"t": "Voight-Kampff data · motdang.net", "u": "https://motdang.net/voight-kampff/data/"},
  {"t": "Voight-Kampff data README · motdang.net", "u": "https://motdang.net/voight-kampff/data/README.txt"},
  {"t": "publish/classify.js · motdang/mot-dang", "u": "https://github.com/motdang/mot-dang/blob/main/publish/classify.js"},
  {"t": "Request · Cloudflare Workers docs", "u": "https://developers.cloudflare.com/workers/runtime-apis/request/"},
  {"t": "RFC 8701: Applying GREASE to TLS Extensibility", "u": "https://www.rfc-editor.org/rfc/rfc8701"},
  {"t": "src/crypto/tls/defaults.go · golang/go", "u": "https://github.com/golang/go/blob/master/src/crypto/tls/defaults.go"},
  {"t": "Rate limiting rules · Cloudflare WAF docs", "u": "https://developers.cloudflare.com/waf/rate-limiting-rules/"},
  {"t": "Rate Limiting · Cloudflare Workers docs", "u": "https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/"},
  {"t": "Sec-Fetch-Mode header · MDN", "u": "https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Sec-Fetch-Mode"},
  {"t": "Sec-Fetch-Mode.json · mdn/browser-compat-data", "u": "https://github.com/mdn/browser-compat-data/blob/main/http/headers/Sec-Fetch-Mode.json"},
  {"t": "lexiforest/curl_cffi · GitHub", "u": "https://github.com/lexiforest/curl_cffi"}
 ]}
---
Between 4 and 7 December 2026 something asked motdang.net for one page, its map of public toilets, 35,725 times. Each request said it came from Chrome. They arrived from 5,727 networks in 183 countries: AT&T, Comcast, Claro in Brazil, home internet providers more than data centres. Counted by network, it looks like a crowd. The encryption handshake says it is one program.

The numbers come from our public bot log, one row for each request the site's classifier does not count as a person [1]. Since 26 November a row carries the caller's network and TLS fingerprint; it has no addresses [2]. Measured today with DuckDB over the files for 26 November to 11 December. Counts are weighted, because the log stores one row in N when the site is busy [2].

## Two runs of about a day, twelve requests a minute, one fingerprint

| | Run 1 | Run 2 |
|---|---|---|
| First request (UTC) | 4 December 16:11 | 6 December 16:02 |
| Last request (UTC) | 5 December 16:47 | 7 December 18:30 |
| Requests | 18,711 | 17,014 |
| Networks | 3,806 | 3,777 |
| Countries | 170 | 166 |

A network here is an ASN, the number of the company that routes a block of addresses. 1,856 of them appear in both runs.

A TLS fingerprint is a hash of the encryption options a program offers when it opens a secure connection. All 35,725 requests share one cipher list, one extension list in one order, one handshake length (508 bytes) and one HTTP version, 1.1. None carries a referrer. Traffic spread over thousands of home networks with one piece of software behind it is the pattern of a residential proxy pool, a service that rents out other people's connections. The log does not show who ran it, or why it wanted toilets.

## A limit per network stops 1.1% of it

A rate limit counts requests per caller and refuses the excess. This scraper gave each caller almost nothing to count: 3,168 of the 5,727 networks sent one request in the whole period, and another 1,007 sent two. The busiest network sent 42 in its busiest hour.

We replayed the log against four rules:

```chart
{"title": "Share of the scraper's 35,725 requests each rule refuses", "unit": "%",
 "rows": [["20 an hour per network", 1.1], ["10 an hour per network", 4.8], ["10 a minute per fingerprint, per Cloudflare location", 0.01], ["Says Chrome, lacks Sec-Fetch-Mode", 100]],
 "note": "Replayed 12 December 2026 over the log rows of 4 to 7 December, in clock hours and clock minutes. The last bar is 100 by construction: the missing header is how the classifier put these rows in the log."}
```

A limit per address does no better than a limit per network, since a network's count is the sum of its addresses. On Cloudflare's Free, Pro and Business plans the address is what a rate limiting rule can count by; counting by fingerprint is an Enterprise feature with Bot Management [7].

A Worker (a small program that runs in front of a site) can count by any key, the fingerprint included. Those counters are separate in each Cloudflare location [8], and the scraper came in through 213 of them. Its busiest minute at any one location came to 13 requests.

## 0.7% of the "Chrome" in the log has Chrome's cipher list

The toilet scraper is one case of a wider habit. In the same 16 days, 119,946 requests came over TLS from callers named Chrome that lacked the header described below. Cloudflare passes a Worker the SHA-1 hash of the caller's cipher list [4]. We opened connections from ordinary tools to a small local listener, computed the same hash, did the same for Go's lists from their cipher codes, and looked each one up in the log:

| Cipher list | Requests | Share |
|---|---|---|
| Go's default lists, current and older | 60,827 | 50.7% |
| The toilet scraper's list, not identified | 47,480 | 39.6% |
| Chromium's | 895 | 0.7% |
| OpenSSL 3 and Homebrew curl | 467 | 0.4% |
| Python 3.13 (requests, httpx, aiohttp) | 330 | 0.3% |
| Everything else, or no fingerprint logged | 9,947 | 8.3% |

Half of it is programs built on Go's standard encryption library, whose list is in its source code [6]. The scraper's list matched none of the tools we ran: Node.js 16, 20, 22 and 24, Python 3.13, curl, OpenSSL 3.4 to 3.6, and browser profiles for Chrome, Safari, Firefox and Tor.

The hash is easy to reproduce. Chrome adds a random placeholder value to its list, a practice called GREASE [5]. Leaving it out gives the value in the log:

```python
import base64, hashlib

def cloudflare_hash(ciphers):          # hex codes, GREASE values left out
    return base64.b64encode(hashlib.sha1(bytes.fromhex(ciphers)).digest()).decode()

chromium = "1301 1302 1303 c02b c02f c02c c030 cca9 cca8 c013 c014 009c 009d 002f 0035"
go = "c02b c02f c02c c030 cca9 cca8 c009 c013 c00a c014 1301 1302 1303"

print(cloudflare_hash(chromium))   # ZxcxA5BufCXNhnBk/n02HY/qk6k=
print(cloudflare_hash(go))         # QrF6UadKW3vtNOqdNqbd4frxxxE=
```

## The check needs one header and no counter

Chrome has sent `Sec-Fetch-Mode` since version 76 [10]. It tells the server whether a request is a page visit (`navigate`), an image or a script's call, and it goes only to secure addresses [9]. A program that copies Chrome's user agent and nothing else leaves it out. Our classifier uses that test [3]. A short version:

```js
// Says Chrome, but lacks the header Chrome sends.
export function costume(headers) {
  const ua = headers.get("user-agent") || "";
  const m = ua.match(/\bChrome\/(\d+)/);
  if (!m || Number(m[1]) < 80) return false;
  if (/bot|crawl|spider|preview|compatible;/i.test(ua)) return false;
  return !headers.has("sec-fetch-mode");
}
```

The second `return false` lets named crawlers through to their own check: Googlebot's user agent also contains the word Chrome. We ran the function today behind a local Node server, each client sending a Chrome user agent:

| Client | Verdict |
|---|---|
| Chromium 159: page, image, frame, script call | pass, all four |
| curl 8.7 | caught |
| Python requests 2.34 | caught |
| Python httpx 0.29 | caught |
| Node.js 24 `fetch` | passes |
| Python curl_cffi 0.17 | passes |

Two tools get through. Node's built-in `fetch` sends `Sec-Fetch-Mode: cors` by itself, though its cipher list is not Chrome's. curl_cffi exists to imitate browsers [11]: its cipher hash in our test is Chromium's own, and it sends the header too. The check finds careless scrapers, and by this log there are many of them.

## Putting it on a site

- Log the verdict for a few days before acting on it. An uptime monitor, a feed reader or a partner's script may also borrow Chrome's name.
- Run it on `https` addresses. Over plain `http` Chrome leaves the header out and would be caught.
- Choose the answer by cost. For a static page, a cached copy costs little. For a search or an AI call, return 403 before the database or the model runs.
- Put the rate limit where a caller has an identity: a login, an API key, a checkout. There it counts a person, and a new address does not reset the count.
- For a page that can be copied cheaply, one more test is available in a Worker: compare `request.cf.tlsClientCiphersSha1` with Chromium's hash. A proxy or antivirus that opens encrypted traffic changes that value for a person using Chrome, so it works as a second signal beside the header.
