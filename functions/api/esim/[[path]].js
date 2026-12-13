/**
 * /api/esim — eSIMs sold on the spot on hongdam.net/esim (her ask 2026-10-24: "a way for a user to download a
 * digital sim directly, right on the spot, with us collecting a small revenue every time it happens").
 *
 *   GET  /api/esim                          {on, slip}: on while the wholesale account answers and holds money
 *   GET  /api/esim/plans?c=JP               {ok, plans: [{code, gb, days, price}]}, prices in baht
 *   POST /api/esim {c, plan, contact, lang} an order: {ok, ref, k, due, cur, promptpay}; the price is worked out here
 *   POST /api/esim/slip  form: ref, slip    the PromptPay slip, checked by SlipOK → paid → the eSIM is ordered
 *   GET  /api/esim/k/<key>                  the buyer's eSIM again (the ?k= link): state, and once issued the
 *                                           LPA string, SM-DP+ address, activation code and data left
 *   POST /api/esim/retry {ref}              the team asks the account again for a paid eSIM that failed
 *                                           Authorization: Bearer TASKS_ADMIN
 *
 * Price: the account's cost in US$ at FX baht to the dollar, plus the Hongdam fee (service esim-fee in
 * data/services.json, on the monthly Shoup walk with every other service: paid eSIMs are its demand), rounded up
 * to a number ending in 9. Each order is also a svc_buy row (card esim, opt esim-fee), so the tracker, the team's
 * state moves and #help-desk see it as they see every order. Bindings: TASKS (D1, tables svc_buy, svc_order,
 * tries, esim: migrations/0011_esim.sql), SLIPOK_KEY + SLIPOK_BRANCH, DISCORD_TASKS, RESEND_API_KEY + ORDER_TO,
 * TASKS_ADMIN, and the wholesale account's key (functions/_esim_vendor.js).
 */
import { checkSlip, slipOn } from '../pay/_verify.js'
import { walkedPrices, PAY } from '../../_shop.js'
import { record, whoHash, SERVICES } from '../../_services.js'
import { tell } from '../../_tasks.js'
import { tryOnce, sweep } from '../../_tries.js'
import { COUNTRIES } from '../../_esim_data.js'
import { vendorOf } from '../../_esim_vendor.js'

export const FX = 35           // baht to the US$ for the cost: above the market rate, for the top-up's fees and the rate moving
export const FEE = 'esim-fee'  // the walked service that is Hongdam's share
const MAX_PLANS = 8

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
})
const clean = (v, max) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '')
const ORIGINS = ['https://hongdam.net', 'https://www.hongdam.net', 'https://hongdam.pages.dev']
const originOk = (o) => ORIGINS.includes(o) || /^http:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?$/.test(o)
const LANGS = ['en', 'th', 'my', 'zh', 'de']
const REF = /^HD-[0-9A-Z]{6}$/
const KEY = /^[A-Za-z0-9_-]{20,40}$/
const ip = (request) => request.headers.get('cf-connecting-ip') || ''
const newRef = () => 'HD-' + crypto.getRandomValues(new Uint32Array(1))[0].toString(36).toUpperCase().padStart(6, '0').slice(-6)
const newKey = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18)))).replace(/[+/=]/g, (c) => ({ '+': '-', '/': '_', '=': '' })[c])
async function sha(s) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** Up to the next number ending in 9: 205 → 209, 199 → 199, 200 → 209. */
export const nine = (n) => Math.ceil((n + 1) / 10) * 10 - 1
/** The buyer's price in baht for a plan costing usd, with the fee in baht. */
export const priceOf = (usd, fee) => nine(Math.ceil(usd * FX) + fee)
/** Today's fee: the walk's number, or the service's opening price before the walk has one. */
export async function feeNow(db, now) {
  try { return (await walkedPrices(db, now))[FEE]?.price || SERVICES[FEE].open } catch { return SERVICES[FEE].open }
}

/** The account's plans for a country, as the page shows them: fixed data, up to 30 days, the cheapest of each
 * size and length, cheapest first. Cached for an hour where the Cache API runs. */
export async function plansFor(env, V, c, fee) {
  const key = `https://hongdam.net/__esim/plans/${c}`
  const cache = typeof caches !== 'undefined' ? caches.default : null
  let list = null
  if (cache) { const hit = await cache.match(key); if (hit) list = await hit.json() }
  if (!COUNTRIES[c].code) return []   // a region whose code at the account is not set yet: card only
  if (!list) {
    list = await V.plans(env, COUNTRIES[c].code)
    if (cache && list.length) await cache.put(key, new Response(JSON.stringify(list), { headers: { 'cache-control': 'max-age=3600' } }))
  }
  const best = new Map()
  for (const p of list) {
    if (!(p.gb > 0 && p.gb <= 50 && p.days >= 1 && p.days <= 30 && p.usd > 0)) continue
    const k = `${p.gb}|${p.days}`
    if (!best.has(k) || best.get(k).usd > p.usd) best.set(k, p)
  }
  return [...best.values()].sort((a, b) => a.usd - b.usd).slice(0, MAX_PLANS)
    .map((p) => ({ code: p.code, gb: p.gb, days: p.days, usd: p.usd, price: priceOf(p.usd, fee) }))
}

async function mail(env, subject, text) {
  const to = (env.ORDER_TO || env.CONTACT_TO || '').split(',').map((s) => s.trim()).filter(Boolean)
  if (!env.RESEND_API_KEY || !to.length) return
  await fetch('https://api.resend.com/emails', {
    method: 'POST', headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: env.CONTACT_FROM || 'Hongdam <hongdam@send.motdang.net>', to, subject, text }),
  }).catch(() => {})
}
const notify = (env, title, lines) => Promise.all([tell(env, title, lines), mail(env, title, lines.join('\n'))])
const lineOf = (e, o) => [
  `eSIM ${e.plan_name} · ฿${e.price} (fee ฿${e.fee}, cost US$${Number(e.cost_usd).toFixed(2)})`,
  o && `Contact: \`${String(o.contact).replace(/`/g, '')}\``,
  `Ref ${e.ref}`,
].filter(Boolean)

/** The account's status for the page: on while it answers and holds at least US$3. Cached two minutes. */
async function status(env, V) {
  if (!V) return false
  const key = 'https://hongdam.net/__esim/balance'
  const cache = typeof caches !== 'undefined' ? caches.default : null
  if (cache) { const hit = await cache.match(key); if (hit) return (await hit.json()).on }
  let on = false
  try { const b = await V.balance(env); on = b == null || b >= 3 } catch { on = false }
  if (cache) await cache.put(key, new Response(JSON.stringify({ on }), { headers: { 'cache-control': 'max-age=120' } }))
  return on
}

async function order(ctx, V, b, now) {
  const { request, env } = ctx
  const c = clean(b.c, 10), plan = clean(b.plan, 80), contact = clean(b.contact, 120)
  const lang = LANGS.includes(b.lang) ? b.lang : 'en'
  if (!COUNTRIES[c]) return json({ ok: false, why: 'card' }, 400)
  if (contact.length < 3) return json({ ok: false, why: 'contact' }, 400)
  const db = env.TASKS
  if (!db || !V) return json({ ok: false, why: 'off' }, 503)
  if (!(await tryOnce(db, [[`esim:ip:${ip(request)}`, 5]], now))) return json({ ok: false, why: 'limit' }, 429)
  const fee = await feeNow(db, now)
  let plans
  try { plans = await plansFor(env, V, c, fee) } catch { return json({ ok: false, why: 'service', retry: true }, 503) }
  const p = plans.find((x) => x.code === plan)
  if (!p) return json({ ok: false, why: 'plan' }, 400)
  try { const bal = await V.balance(env); if (bal != null && bal < p.usd) return json({ ok: false, why: 'stock' }, 503) } catch { return json({ ok: false, why: 'stock' }, 503) }
  const key = newKey(), k = await sha(key), name = `${COUNTRIES[c].en} · ${p.gb} GB · ${p.days} days`
  let ref = ''
  for (let i = 0; i < 3 && !ref; i++) {
    const r = newRef(), at = new Date(now).toISOString()
    try {
      await db.batch([
        db.prepare('INSERT INTO svc_buy (ref, card, opt, qty, addon, total, due, cur, contact, note, lang, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)')
          .bind(r, 'esim', FEE, 1, 0, p.price, p.price, 'THB', contact, name, lang, at),
        db.prepare('INSERT INTO esim (ref, country, plan, plan_name, cost_usd, price, fee, k, created_at) VALUES (?,?,?,?,?,?,?,?,?)')
          .bind(r, c, p.code, name, p.usd, p.price, fee, k, at),
      ])
      ref = r
    } catch { /* a ref taken, or the database busy: try another */ }
  }
  if (!ref) return json({ ok: false, why: 'off' }, 500)
  ctx.waitUntil(record(db, FEE, await whoHash(contact), 'buy', now))
  return json({ ok: true, ref, k: key, due: p.price, cur: 'THB', promptpay: PAY.promptpay, plan: name })
}

/** Ask the account for the eSIM of a paid order, once: the state moves paid|failed → ordering first, so two
 * requests at once cannot both buy it. Then reads the profile back, a few tries a few seconds apart. */
export async function issue(env, V, e, { waits = [2000, 3000, 5000], sleep = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  const db = env.TASKS
  if (e.state === 'paid' || e.state === 'failed') {
    const u = await db.prepare("UPDATE esim SET state = 'ordering', why = NULL WHERE ref = ? AND state IN ('paid','failed')").bind(e.ref).run()
    if (u?.meta?.changes !== 1) return db.prepare('SELECT * FROM esim WHERE ref = ?').bind(e.ref).first()
    try {
      const no = await V.order(env, e.plan, e.ref)
      await db.prepare("UPDATE esim SET state = 'ordered', vendor_order = ? WHERE ref = ?").bind(no, e.ref).run()
      e = { ...e, state: 'ordered', vendor_order: no }
    } catch (err) {
      const why = String(err?.message || err).slice(0, 300)
      await db.prepare("UPDATE esim SET state = 'failed', why = ? WHERE ref = ?").bind(why, e.ref).run()
      return { ...e, state: 'failed', why }
    }
  }
  if (e.state !== 'ordered') return e
  for (let i = 0; i <= waits.length; i++) {
    let got = null
    try { got = await V.get(env, e.vendor_order) } catch { got = null }
    if (got?.lpa) {
      const at = new Date().toISOString()
      await db.prepare("UPDATE esim SET state = 'issued', iccid = ?, lpa = ?, issued_at = ? WHERE ref = ? AND state = 'ordered'").bind(got.iccid || null, got.lpa, at, e.ref).run()
      return { ...e, state: 'issued', iccid: got.iccid, lpa: got.lpa, issued_at: at }
    }
    if (i < waits.length) await sleep(waits[i])
  }
  return e
}

/** LPA:1$<SM-DP+ address>$<activation code> → its parts, for typing in by hand. */
export function parts(lpa) {
  const m = /^LPA:1\$([^$]+)\$([^$]*)/.exec(lpa || '')
  return m ? { lpa, smdp: m[1], code: m[2] } : { lpa, smdp: '', code: '' }
}

/** What the buyer's page gets for one eSIM row. */
async function view(env, V, e, key) {
  const out = { ok: true, ref: e.ref, k: key, plan: e.plan_name, state: e.state }
  if (e.state === 'booked') return { ...out, due: e.price, cur: 'THB', promptpay: PAY.promptpay }
  if (e.state !== 'issued') return out
  out.esim = parts(e.lpa)
  try { const left = V && e.vendor_order && (await V.usage(env, e.vendor_order)); if (left) out.esim.left = left } catch { /* the eSIM shows without it */ }
  return out
}

async function slip(ctx, V, now) {
  const { request, env } = ctx
  let form
  try { form = await request.formData() } catch { return json({ ok: false, why: 'nofile' }, 400) }
  const ref = clean(form.get('ref'), 12)
  if (!REF.test(ref)) return json({ ok: false, why: 'ref' }, 404)
  const db = env.TASKS
  if (!(await tryOnce(db, [[`slip:ip:${ip(request)}`, 10], [`slip:ref:${ref}`, 5]], now))) return json({ ok: false, why: 'tries' }, 429)
  ctx.waitUntil(sweep(db, now))
  const [o, e] = await Promise.all([db.prepare('SELECT * FROM svc_buy WHERE ref = ?').bind(ref).first(), db.prepare('SELECT * FROM esim WHERE ref = ?').bind(ref).first()])
  if (!o || !e) return json({ ok: false, why: 'ref' }, 404)
  if (o.state === 'booked') {
    const r = await checkSlip(env, form.get('slip'), o.due)
    if (!r.ok) return json({ ok: false, why: r.why })
    const u = await db.prepare("UPDATE svc_buy SET state = 'paid', paid_ref = ? WHERE ref = ? AND state = 'booked'").bind(r.transRef, ref).run()
    if (u?.meta?.changes === 0) return json({ ok: false, why: 'state' })
    await db.prepare("UPDATE esim SET state = 'paid' WHERE ref = ? AND state = 'booked'").bind(ref).run()
    ctx.waitUntil(record(db, FEE, await whoHash(o.contact || ''), 'paid', now))
    e.state = 'paid'
  } else if (o.state !== 'paid' && o.state !== 'done') return json({ ok: false, why: 'state' })
  const done = await issue(env, V, e)
  const lines = lineOf(done, o)
  if (done.state === 'issued') {
    ctx.waitUntil(Promise.all([
      db.prepare("UPDATE svc_buy SET state = 'done' WHERE ref = ? AND state = 'paid'").bind(ref).run(),
      notify(env, `eSIM sold ${ref}`, ['Paid by PromptPay and installed from the page', ...lines]),
    ]))
  } else if (done.state === 'failed') {
    ctx.waitUntil(notify(env, `eSIM paid, not issued ${ref}`, [`The account said: ${done.why}`, 'Top up the account, then POST /api/esim/retry {ref}, or refund the buyer.', ...lines]))
  }
  // The keep key is not in the database (only its hash): the page has it from the order and puts it in the address.
  return json({ ...(await view(env, V, done, '')), k: undefined })
}

async function mine(env, V, key) {
  if (!KEY.test(key)) return json({ ok: false, why: 'gone' }, 404)
  const db = env.TASKS
  let e = await db.prepare('SELECT * FROM esim WHERE k = ?').bind(await sha(key)).first()
  if (!e) return json({ ok: false, why: 'gone' }, 404)
  if (e.state === 'ordered' && V) e = await issue(env, V, e, { waits: [] })
  return json(await view(env, V, e, key))
}

async function retry(ctx, V, b) {
  const { request, env } = ctx
  const key = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '')
  if (!env.TASKS_ADMIN || key !== env.TASKS_ADMIN) return json({ ok: false, why: 'key' }, 401)
  const ref = clean(b.ref, 12)
  const e = REF.test(ref) && (await env.TASKS.prepare('SELECT * FROM esim WHERE ref = ?').bind(ref).first())
  if (!e) return json({ ok: false, why: 'ref' }, 404)
  if (!['paid', 'failed', 'ordered'].includes(e.state)) return json({ ok: true, ref, state: e.state })
  const done = await issue(env, V, e)
  if (done.state === 'issued') ctx.waitUntil(env.TASKS.prepare("UPDATE svc_buy SET state = 'done' WHERE ref = ? AND state = 'paid'").bind(ref).run())
  return json({ ok: true, ref, state: done.state, why: done.why || undefined })
}

async function handle(ctx, now) {
  const { request, env, params } = ctx
  const path = [].concat(params.path || [])
  const V = vendorOf(env)
  if (request.method === 'GET' && !path.length) return json({ on: !!env.TASKS && slipOn(env) && (await status(env, V)), slip: slipOn(env) })
  if (request.method === 'GET' && path[0] === 'plans') {
    const c = clean(new URL(request.url).searchParams.get('c'), 10)
    if (!COUNTRIES[c]) return json({ ok: false, why: 'card' }, 400)
    if (!V) return json({ ok: false, why: 'off' }, 503)
    try { return json({ ok: true, plans: (await plansFor(env, V, c, await feeNow(env.TASKS, now))).map(({ usd, ...p }) => p) }) } catch { return json({ ok: false, why: 'service', retry: true }, 503) }
  }
  if (!env.TASKS) return json({ ok: false, why: 'off' }, 503)
  if (request.method === 'GET' && path[0] === 'k' && path.length === 2) return mine(env, V, clean(path[1], 60))
  if (request.method !== 'POST') return json({ ok: false, why: 'route' }, 404)
  if (path[0] === 'slip') return V ? slip(ctx, V, now) : json({ ok: false, why: 'off' }, 503)
  let b
  try { b = await request.json() } catch { return json({ ok: false, why: 'body' }, 400) }
  if (!b || typeof b !== 'object' || Array.isArray(b)) return json({ ok: false, why: 'body' }, 400)
  if (!path.length) return slipOn(env) ? order(ctx, V, b, now) : json({ ok: false, why: 'off' }, 503)
  if (path[0] === 'retry') return V ? retry(ctx, V, b) : json({ ok: false, why: 'off' }, 503)
  return json({ ok: false, why: 'route' }, 404)
}

export async function onRequest(ctx) {
  const { request } = ctx
  const origin = request.headers.get('origin')
  if (request.method === 'OPTIONS') {
    if (!origin || !originOk(origin)) return new Response(null, { status: 403 })
    return new Response(null, { status: 204, headers: { 'access-control-allow-origin': origin, 'access-control-allow-methods': 'GET,POST', 'access-control-allow-headers': 'content-type', vary: 'origin' } })
  }
  if (request.method === 'POST' && origin && !originOk(origin)) return json({ ok: false, why: 'origin' }, 403)
  const res = await handle(ctx, Date.now())
  if (origin && originOk(origin)) { res.headers.set('access-control-allow-origin', origin); res.headers.set('vary', 'origin') }
  return res
}
