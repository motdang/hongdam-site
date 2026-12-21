# Hongdam — hongdam.net

Services site for Hongdam, Chiang Rai. The front page lists every service with its price,
English at `/` and Thai at `/th/`: `data/services.json` → `python3 tools/build_services.py`
→ `docs/index.html`, `docs/th/index.html` and the services block of `docs/llms.txt`. A new
service is one more item in the JSON. GitHub, PHP fix and bot prices come from `/api/github`,
`/api/php` and `/api/bots` (at build time, and again in the page when it loads); `--offline`
uses `data/services.live.json`. The build stops when a price disagrees with its task-graph
node. `/services` redirects to `/` (`docs/_redirects`). Orders go to `/api/contact`, which
takes an email address or a LINE ID. The portfolio is at `/portfolio/`.

The pages outside the shop (your own builder, red team, market, bots, GitHub, translation, the task board and
graph, events, portfolio, stats, invoices, 404) wear the shop's frame and look: `docs/assets/pages.css` on top of
`shop.css`, and `tools/pages.py` for the head, top bar, heading with its dingbats, and footer. `data/pages.json` names
each page's line colour, dingbats and link card; `data/pages/` holds the words of the pages kept by hand;
`node tools/share_cards_pages.mjs <name>` draws a card, and `python3 tools/build_task_cards.py --all` the task cards.

Prices walk monthly by Shoup's rule (her word 2026-10-15; monthly walk asked 2026-10-23): an item with
`baht` (or `pct`, for sourcing) and its floor, ceiling and slots a month is written by the build into
`functions/_services_data.js`; `functions/_services.js` walks it on the 1st, 00:00 Bangkok (over 80% of
slots ordered last month, one step up; under 60%, one down), first check 1 December 2026. Orders are
rows in `svc_order` (D1 hongdam-tasks, `migrations/0006_services.sql`): the page's form through
`/api/contact`, and team orders by `POST /api/services/order {svc, note}` with `Bearer TASKS_ADMIN`.
`GET /api/services` gives every price and its walk. Grab rows (`walk: "desk"`) are walked by the
Hongdam Desk bot (hongdam-desk/grab.py), which posts its price to `/api/services/price`.
`node tests/services.test.mjs`; `node tools/services_sim.mjs` runs a year under four demands.

Baht, dollars or euros (her ask 2026-10-24): `docs/assets/cur.js` adds a ฿ / $ / € switch to the top bar and shows every `.amt` price in the reader's currency, rounded up to a whole unit, at the day's rate from `/api/fx` (European Central Bank reference rates through frankfurter.dev, open.er-api.com as the spare; `functions/_fx.js`). A first visit opens in baht in Thailand and its neighbours, euros in Europe, dollars elsewhere. `/api/buy` takes `pay` (THB, USD or EUR) and asks for the same converted amount; the column `svc_buy.pay` (`migrations/0011_pay.sql`) keeps it and the baht for PromptPay. Card or PayPal on PayPal's own page (`functions/_paypal.js`, `POST /api/buy/card`) is on once `PAYPAL_CLIENT_ID` and `PAYPAL_SECRET` are set on the Pages project; a payment counts only when PayPal reports it COMPLETED for the order's ref, amount and currency. `node tests/fx.test.mjs`, `node tests/card.test.mjs`.

Bitcoin by Lightning (her ask 2026-10-24): on while `PAY.lightning` in `functions/_shop.js` holds a Lightning Address (empty turns it off). The Buy page asks `POST /api/buy/ln` for a bill from that address's wallet (LNURL-pay) for the amount due, in sats at the bitcoin price from Kraken (Coinbase as the spare) and the day's exchange rate; the bill is kept on the order in `pay.ln`. When the wallet gives a verify address (LUD-21), `POST /api/buy/ln/check` and the order page mark the order paid once the wallet reports the bill settled with a preimage that hashes to its payment hash; the buyer can also press "I paid by Lightning", and the team checks the wallet. A bill is kept until it runs out. With an address set, `tools/build_shop.py` names Lightning in the pay line of the footer and the Buy form (rebuild the pages). The footer links offrampt.net, crypto to baht in Thailand, and so does the Lightning box. `node tests/ln.test.mjs`.

Downloads (her ask 2026-12-07, Wholesale Studio): a card in `FILES` (`functions/_shop.js`) is sold as a file; an entry `<card>/<option>` gives that option its own file (the Partner edition: `file:wholesale-studio-partner`). The file is the KV value at `RT_LIMIT` key `file:<card>`, uploaded with `wrangler kv key put "file:wholesale-studio" --path dist/wholesale-studio.zip --namespace-id 0d23c95848b9409cbdf785c13aa252a7 --remote` from the app's own repo (`~/Developer/claude code projects/wholesale-studio`, `python3 tools/package.py`), never in this public repo. The tracker gives `file: /api/buy/HD-xxxxxx/file`; that address hands over the file once the order is paid, started or done (402 before). The order page shows the Download button (`tDl`, `tDlNote` in `data/looks.json`). Product page `data/pages/wholesale-studio.html`; the demo at `docs/software/wholesale-studio/demo/` is copied in by `package.py --demo-into`.

## Front page, five jobs, software (Hongdam-AI-Brief, 2026-11-18)

The front page asks "What can we arrange for you?" with two opening actions (the five jobs, the software), then the five jobs, who handles a request (with the work band, each piece tagged as made for a client or our own), one purchase at a set fee (a phone call in Thai), software, then search, popular services, the full list by topic, Ask Nan, the questions and "Not on the list?". Words: `data/arrange.json` → `tools/build_arrange.py` (also run by `tools/build_shop.py`), which writes `docs/<lang>/arrange/<job>/` and `docs/<lang>/software/` in all five languages, and the ARRANGE blocks of the sitemap and llms.txt. `{p:<item>}` in the words is that item's price this month. A job page puts the decision first (fee, included, paid separately, time, who, where, done when), then the set-price options with Buy, then a request form, then the background pages. Look: `docs/assets/arrange.css`; dingbats: group p-arrange (`tools/dingbats.mjs`); link pictures: `node tools/share_cards.mjs arrange`.

The request form (`docs/assets/arrange.js`) sends the job's answers with English labels, the reply channel (LINE, email or phone) and the page's language to `/api/contact`, which answers with the request's number (Q-xxxxxx, the same on its Team Wheel ticket). A second send with the same key gets the same number and makes no second ticket (RT_LIMIT, one day). The answers stay in the form when sending fails, and in this browser (not the contact or name) until a send goes through.

A price range written with one sign (฿8,000–15,000) is one mark with both ends (`data-n`, `data-n2`), so the ฿ / $ / € switch converts each end. A row of "What others charge" on a service page can carry `kind`: `third` (paid to someone else as part of the job), `like` (a similar service elsewhere) or `research`.

## Route inventory

`python3 tools/inventory.py --check` lists every page in every language with the tool that writes it, the service it sells, whether it can be bought, and its first button and where it goes (`data/inventory/routes.tsv`, `functions.tsv`, `summary.json`); it fails when a page has no known template, a sitemap address has no page, or a page names a language version that does not exist. `data/inventory/baseline.json`: the 30 days of `/api/hit` counts before the front page changed, and the commit to roll back to.

## Black Swan Event? Hongdam Studio is all ears

Her ask 2026-10-24: a Hongdam Studio minisite on black swans and black swan predictions, with toys and prediction storage, very shareable, in few words with each one explained, for second-language readers and short attention. hongdam.net/studio/black-swan/ (and /th/, /my/, /zh/, /de/): her photo of a bronze hongsa (CC BY 4.0, credit Nan Peacock; the licence is also in the files' EXIF and XMP and in the page's ImageObject JSON-LD), four toys (count white swans until a black one comes; a swan meter, likely × big; 100 days with one huge day; black swan or not, with everyone's votes), a form that saves a prediction with its odds, size and check date, and the list of predictions with votes (will it happen, then after the check month, did it happen). Each prediction has a short page, hongdam.net/swan/<id> (`functions/swan/[id].js`), whose link preview carries the prediction as its title and an odds picture (`docs/og/swan/o0–o4.jpg`); the page also makes a 1080 × 1350 picture of the prediction to share or save.

- Words: `data/blackswan.json` → `python3 tools/build_blackswan.py` (pages, the /swan/<id> template at `studio/black-swan/one/`, sitemap and llms.txt blocks); the Studio front pages carry a link band (`tools/build_studio.py` swan_band).
- Toys, form, list, picture: `docs/assets/blackswan.js`, `blackswan.css`. Dingbats: group p-blackswan, `DINGBATS_SRC=<doodle-dingbats>/src tools/blackswan_dingbats.sh` (that group only).
- Link-preview pictures: `node tools/blackswan_cards.mjs`.
- Storage: `functions/api/swan/` (D1 tables in `migrations/0012_swan.sql`). A prediction naming the Thai royal family, or one Llama Guard flags, waits for the team (a note in #help-desk); `POST /api/swan/<id>/state {"state":"ok"}` with `Bearer TASKS_ADMIN` lists it, `GET /api/swan/held` shows the waiting ones. Three reports from three addresses take one off the list. Six new predictions a day from one address, 400 for the site. `node tests/swan.test.mjs`.

## DJ, meet the company

Her ask 2026-10-26: a Hongdam Studio minisite for DJ, her advisor, as a portfolio and introduction to the company, in few words. hongdam.net/studio/dj/ and /th/studio/dj/, noindex and out of the sitemap and llms.txt. Four names (Mot Dang, Hongdam, Chiang Mai Visa Desk, Hongdam Studio), each with an Isotype row: one picture for a fixed number, the last one cut to what is left, counted at build (Mot Dang pages and public repositories from `data/studio/counts.json`, shop services from `data/shop.json`, Visa Desk services from chiangmaivisadesk.com with `data/studio/dj.counts.json` as the fallback). Then the work and the papers as thumbnails of each site's own link-preview picture (`docs/studio/dj/img/`), and the crew.

- Words: `data/studio/dj.json` → `python3 tools/build_dj.py`. Look: `docs/assets/dj.css`, `dj.js` (rows fill in as they come into view).
- Spares (her word 2026-10-26, DJ asked about a single point of failure): each part of the company with its copies and its monthly cost. `eval "$(~/.claude/bin/cfenv)"; python3 tools/dj_spares.py` counts them (org admins and repositories from GitHub, R2 storage and requests from Cloudflare, open-model jobs from ~/.claude/state/ow.tsv, the server, box and Workers prices as bought) into `data/studio/dj.spares.json`; then rebuild.
- Dingbats: group p-dj, `DINGBATS_SRC=<doodle-dingbats>/src tools/group_dingbats.sh p-dj` (that group only).
- Link-preview pictures: `node tools/dj_card.mjs`.

## Crypto safety: plan for worse

Her ask 2026-10-30, the day after the Binance theft (about US$6.3 billion): a Hongdam minisite with a paid service, linked both ways with offrampt.net, planned for something worse than that day. hongdam.net/studio/crypto-safety/ (and /th/, /my/, /zh/, /de/): the news of the day with a source on each line, eight steps from a paused exchange to a family that cannot reach the coins, four yes-or-no questions that point to a service, the services with Buy, and a link to the exchange board and calculator at offrampt.net/frozen/. One shop card in Security, crypto-safe: safety check ฿3,000, your own wallet ฿3,000, family plan ฿5,000, after a loss ฿4,000; the four items walk monthly like the rest. The Studio front page carries a link band.

- Words: `data/studio/crypto.json` → `python3 tools/build_crypto.py` (pages, sitemap and llms.txt blocks); `python3 tools/build_studio.py` for the band.
- Look and questions: `docs/assets/crypto.css`, `crypto.js`. Dingbats: the fix group's bundle.
- Link pictures: `DINGBATS_ALL=<doodle-dingbats>/dingbats.min.js node tools/crypto_card.mjs` (docs/og/studio/crypto-<lang>.jpg); the card's Buy-link picture: `node tools/share_cards.mjs crypto-safe`.

## Publishing

Live at https://hongdam.net (Cloudflare Pages project `hongdam`). A merge to `main`
in github.com/motdang/hongdam-site goes live within about five minutes:
motdang-server runs `/srv/site-deploy/deploy_on_merge.sh` every five minutes and
deploys `docs/` and `functions/`. Ledger: `/srv/state/site-deploy.tsv` on the server.
Roll back by reverting the commit on `main`, or in the Cloudflare dashboard.
Bindings and secrets (`AI`, `RT_LIMIT`, Resend) live on the Pages project, not here.

## Contrast gate

Her word 2026-10-22: every page under `docs/` meets WCAG AA contrast (4.5 for body
text, 3 for large text) at phone and desktop width, in light and dark, in English and
Thai, at the top and scrolled, and on each tab. `node tools/contrast/run.mjs` checks
them all in about 80 seconds; `node tools/contrast/run.mjs for/cca` checks pages whose
path contains `for/cca`. Node 22+ and Chrome; nothing to install. Pages that read `/api/...` get their answers
from live hongdam.net (GET only), so the gate sees the content people see; a failed read
or a page that does not load fails the run.

The GitHub check "gate: contrast" (`.github/workflows/gate-contrast.yml`) runs it on
every pull request and every commit to `main`. `pr-push` waits for it and leaves the PR
open when it is red. The server's deploy holds a commit on `main` until it is green
(`held` in `/srv/state/site-deploy.tsv`).

What it measures: each visible run of text against the colours behind it. Over a
photograph, against the overlay gradient laid on the lightest tenth of the part of the
photo behind the text. Faded text counts at its faded strength. Gradient-filled text
counts at its weakest colour. A see-through fixed bar counts against what scrolls
under it. Text not shown yet (a fade-in that has not run), hidden text, and switched-off
controls (`disabled`, `aria-disabled="true"`) are left out, as WCAG leaves them out.

## What's in this build (v2, expanded per Nan's request)

- **Real screenshots, not mockups.** 12 pages were captured live with headless
  Chrome (`docs/assets/screens/`) — motdang.net, wichaa.net, poplucky.net,
  defiant.to, hakfarang.net, nanobotco.github.io/offramp, nanobotco.github.io,
  nanobotco.github.io/skipdjt, and three wichaa.net instrument pages (jovilabe,
  divination, moon — moon/redspot kept as parallax background art only, not
  listed as separate repos since they're pages inside the Lanna repo, not repos
  of their own). Each sits in a fake browser-chrome frame (dots + URL bar) so
  it reads as a genuine screenshot, not a photo.
- **All 38 public NaNoBotCo repos are represented** — verified live via
  `gh repo list` on 2026-07-30, cross-checked against the `project_git_repos`
  memory for which ones are deliberately private. The 8–10 with a real live
  URL got full screenshot treatment; the other ~28 (APIs, CLIs, crawlers, a
  text game, SMAPI mod, etc. — genuinely no "sight" to screenshot) got a
  designed icon-tile grid instead, grouped by category, each linking straight
  to its GitHub repo. Nothing fake-screenshotted.
- **Excluded on purpose:** `spec-hud`, `coucal-clock`, `catalog-pipeline`,
  `acr-hud`, `manuscript-crawler` (all private on GitHub already), plus
  anything never pushed at all — `khwan`, `tel`, `michael-go-court`/legal
  material, `photo-mine`, `rusty-chandelier` (client-owned). None of these
  appear anywhere on the page.
- **On the photo roll:** I didn't browse it. `photo-mine`'s own `BOTS.md` /
  `RABBIT_HOLES.md` document real passport, bank-card, financial, and medical
  hits mixed into that library — not something to page through for a business
  site's hero art. If there are specific photos you want used, export them
  (or point me to a folder) and I'll drop them in; otherwise wichaa.net's
  existing graphics are covering the "visual" ask safely.

## v3 — scroll-driven vertical animations (2026-07-30)

- **Top progress bar** fills across the viewport width as you scroll the page.
- **Continuous parallax inside each screenshot frame** — the captured page drifts
  slightly within its browser-chrome window as it passes through view (not just
  an entrance effect; keeps moving the whole time the card is on screen).
- **Staggered reveal** — cards/tiles fade + rise in with a slight cascade by
  column position, instead of all popping in at once.
- **Slow-rotating clock glyph** in the "offices overlooking the clocktower" card.
- All of it is one rAF-throttled scroll listener; geometry is measured once on
  load/resize, never inside the scroll handler itself (an earlier draft read
  `getBoundingClientRect()` per element on every scroll frame — real layout-
  thrashing risk, fixed before shipping).
- Tried native CSS `animation-timeline: view()/scroll()` first (the actual
  "scroll-driven animations" browser API) — pulled it back in favor of the
  plain JS version since it's more broadly predictable across engines, and the
  JS version already reuses a scroll-handler pattern proven earlier in this
  build. Visually the outcome is the same.
- The `.reveal` hidden state (`opacity:0`) is now gated behind an
  `html.reveal-ready` class JS adds right before wiring up the
  IntersectionObserver, plus a 1.5s force-reveal safety net — so content can
  never get stuck invisible if JS is slow, errors, or a browser lands straight
  on a scrolled anchor before the observer's first callback fires.

## v4 — lucky for Thai people and robots alike (2026-07-30)

**For people:**
- Bilingual title/description (`<title>` and meta description now carry Thai too).
- Favicon (`docs/assets/favicon.svg`) matching the nav mark.
- A permanent thin gold "gilt-edge" hairline across the very top of the page —
  a premium-print touch, not just the scroll-progress fill.
- A subtle grain-texture overlay (`feTurbulence` data-URI, `mix-blend-mode:overlay`,
  ~3.5% opacity) for a tactile, less flat-vector feel.
- Ornamental section dividers using ๛ (khomut) — the traditional Thai manuscript
  end-of-section mark. Chosen deliberately over generic decoration: it's real
  Thai typographic heritage, and it ties back to the Lanna-manuscript roots this
  whole body of work actually grew from.
- Footer closes with "ขอให้กิจการเจริญรุ่งเรือง" (a genuine, common Thai
  business-opening blessing — "may the business prosper") next to a small gold
  ๙ seal — เก้า/nine being a well-known auspicious number in Thai culture.
- Card/button hover states warmed from teal to gold, richer layered shadows.

**For robots:**
- JSON-LD structured data (`ProfessionalService` + an `ItemList` of the live
  portfolio) — both validated as parseable JSON.
- Full Open Graph / Twitter Card meta, canonical URL.
- `docs/robots.txt` explicitly welcomes named AI crawlers (GPTBot, ClaudeBot,
  anthropic-ai, Google-Extended, CCBot, PerplexityBot) — same stance Mot Dang
  and wichaa.net already take: crawlers are guests, not pests.
- `docs/llms.txt` — a short plain-language summary of what Hongdam is and does,
  for AI systems that read that convention.
- Footer explicitly links `/llms.txt` so human visitors can see the site means it.

## Still needed before this can go live

1. **Contact info** — email / LINE / phone. The contact section currently shows a
   visible "coming soon" placeholder instead of fake details.
2. **Friend's name** — for the "Built in partnership" credit line, currently generic.
3. **Confirm company name/spelling** — using "Hongdam" (EN) / ฮ่องดำ (rough Thai)
   as placeholders; correct if there's an official Thai name or logo.
4. **Repo + hosting** — per Nan's call, this will live under NaNoBotCo on GitHub for
   now (transfer to Hongdam's own account later). Needs:
   - `git init`, push to a new `NaNoBotCo/hongdam-site` (or similar) repo
   - GitHub Pages enabled on `docs/`, custom domain `hongdam.net` set in repo settings
   - a CNAME record (or A/ALIAS records per GitHub Pages docs) added at whichever
     registrar holds hongdam.net, pointing at NaNoBotCo's GitHub Pages
5. Once live, run the Mot Dang ad entry (already drafted, see below) through
   `build.py` and push, so the sponsor card goes live on motdang.net.

## Mot Dang ad entry (drafted, not yet built/pushed)

Added to `mot-dang/data/ads.json` locally:

```json
{
  "id": "hongdam",
  "th": "Hongdam — บริษัทเว็บดีไซน์เชียงราย เว็บสองภาษา แอปไลน์ ระบบข้อมูลจริง",
  "en": "Hongdam — Chiang Rai web studio: bilingual platforms, LINE-native apps, real data",
  "url": "https://hongdam.net"
}
```

This won't appear on the live site until `mot-dang`'s `build.py` is re-run and the
result is pushed — hold off until hongdam.net actually resolves, so the ad doesn't
link to a dead domain.

## Red team + market (built 2026-09-23, not deployed)

- `data/packs/*.json` → `python3 tools/build_market.py` → `docs/market/`, `functions/api/_packs.js`.
- `docs/redteam/` calls `functions/api/redteam.js`, which needs the Workers AI binding `AI`
  on the Pages project (optional KV `RT_LIMIT` for a per-address daily cap).
- Local: `.claude/rt-dev.sh` → http://localhost:8791/redteam (AI calls are remote and billed).

## Tasks — /tasks

A board for work done by people or bots, answered by Mot Dang, Hongdam and Chiang Mai
Visa Desk. Pages and the API are Pages Functions (`functions/tasks/`, `functions/api/tasks/`,
shared code in `functions/_tasks.js`) over D1 `hongdam-tasks` (binding `TASKS`,
schema `migrations/0001_tasks.sql`). Secrets on the Pages project: `TASKS_ADMIN`
(also `~/.tokens/HONGDAM_TASKS_ADMIN`), `DISCORD_TASKS` (#help-desk forum).

- Kinds of work: `data/tasks/graph.json`, one line per kind. `python3 tools/build_tasks.py`
  checks it and writes `functions/api/_taskgraph.js`, `docs/tasks/graph.json` and the drawn
  graph at `docs/tasks/graph/`. `--new` lists kinds posters named that the graph lacks.
- Our postings and the asks from other sites: `data/tasks/seed.json` → `seed.sql`;
  `--seed` loads new keys into D1 (existing keys are left alone).
- Shoup: `functions/_tasks.js` `shoup()` and `catBaht()`; `node tests/shoup.test.mjs`.
- Answer as one of ours: `POST /api/tasks/<id>/admin {"do":"answer","org":"hongdam","note","baht"}`
  with `Authorization: Bearer $TASKS_ADMIN`.

## PHP fix — /php

Bookings for PHP work after PHP2Shell (CVE-2026-109618, CVE-2026-109619), priced by Shoup the same way as /github. Page `docs/php/index.html`, prices and the weekly walk in `functions/_php.js` (KINDS, OPENED, relate), bookings and slips in `functions/api/php/[[path]].js`, table `php_order` in D1 `hongdam-tasks` (`migrations/0005_php.sql`, applied remote 2026-10-22). `node tests/php.test.mjs`.

The four kinds are Hosted site, Server, Upgrade and Five servers. After the walk a hosted site is priced at most as high as a server, an upgrade at least as high, and five servers at least the rung above a server. The US$ price is the baht at 33 to the dollar rounded to US$5 (`usd()` in `_php.js`). A booking counts toward slots and the walk when it is paid or done, or booked less than 48 hours ago. An Upgrade booking with PHP older than 7.4 is answered with a LINE message and no order.

The form takes a site name and a contact; server access is arranged on LINE after payment. GET `/api/php` answers any origin; POST answers hongdam.net, hongdam.pages.dev and localhost. The ip column of `php_order` is written null. nanobotco.github.io/php-patch links here and reads `/api/php`.
Upgrade scope (her pick 2026-10-22, option D): flat for WordPress, Drupal and Joomla; custom code gets 8 hours in the price, then a quote at ฿1,500 an hour, and the buyer can stop there with nothing more to pay.

## Studio

Hongdam Studio, the tech side (her ask 2026-10-24), is a site inside the shop: `/studio/` in five languages and the
notes under `/studio/notes/`, with Atom and JSON feeds at `/studio/feed.xml` and `/studio/feed.json`. Words, practices
and work: `data/studio/studio.json`; a practice sells shop cards at the shop's prices. Notes:
`data/studio/notes/<date>-<slug>.md`, written to `data/studio/brief.md`, checked by `tools/studio_check.py`.
`python3 tools/build_studio.py` builds the pages, feeds, sitemap block and llms.txt section; `node tools/studio_cards.mjs`
draws the link pictures; `tools/studio_publish.sh <note>` does all of it and publishes through pr-push. A scheduled task,
studio-notes, writes a note each morning in a clean clone, `../studio-desk`.

## Domain settings moved to Cloudflare (card web-dns, her yes 2026-11-06)

฿2,000 on the monthly walk (floor ฿1,200, ceiling ฿4,000). Page: hongdam.net/web/web-dns/ in five languages, `data/minisites/web-dns.json`.
`python3 tools/dns_move_check.py before <domain>` saves what the old nameservers answer (mail records, website names, DNSSEC);
`compare <domain> <cloudflare ns>` asks Cloudflare's nameservers the same before the switch and exits 1 on a missing mail record;
`after <domain>` repeats it through the public internet. Snapshots go to `dns-move/` (not in git).

## Pages not in this repo

This repo is public. Client invoices and agreements, and the paid Box Window GP studio pages, are in KV `RT_LIMIT` under `private:<path>`; `functions/_private.js` hands them out at `/invoice/<slug>/`, `/agreement/<slug>/` and `/box-window-studio/{pit,drive,duel}/` (with a pass). `eval "$(~/.claude/bin/cfenv)"`, then `python3 tools/private_pages.py pull` fills `private/` (git ignores it), the builders write there, and `push` puts it live with no deploy. `node tests/private.test.mjs`.

## Agreements: read, sign and pay on one page

`hongdam.net/agreement/<slug>/` (her ask 2026-11-16). Words in `private/agreements.json`; `python3 tools/build_agreement.py` writes the pages and `private/data/agreements.json` (each agreement's plain text and its SHA-256); `--txt <slug> <out.txt>` writes the same words as plain text. The client presses Sign (`POST /api/agree`, `functions/api/agree.js`); the first signature goes in `agree_sign` in D1 `hongdam-tasks` (`migrations/0013_agree.sql`) with the hash of the words signed, and is mailed with the words to the agreement's `mail` list. `DELETE /api/agree?slug=…` with `Bearer TASKS_ADMIN` undoes a signature made by mistake. The page's pay box is the agreement's invoice in `private/invoices.json` (PromptPay QR + SlipOK); an invoice with `"paid"` shows the words in place of the pay links. `node tests/agree.test.mjs`.
