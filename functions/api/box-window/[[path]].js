/**
 * /api/box-window/…  The studio sale.
 *   GET  status        {open, paid, price, key}: key is the buyer's link for opening the studio on another device
 *   POST buy           a PayPal order at BW_PRICE / BW_CUR: {url} of PayPal's page
 *   GET  back?ref=…    PayPal sends the buyer here; the capture is checked with PayPal before the pass is set
 *   GET  key?k=…       the buyer's own link: sets the pass in this browser
 *   GET  pass?k=…      OWNER_PASS: a pass with no payment
 *   POST hook          PayPal webhook: a refunded or reversed capture revokes its pass
 * Checkout is open when PAYPAL_CLIENT_ID, PAYPAL_SECRET, BW_KEY and D1 TASKS are all there.
 */
import { cardOn, startCard, finishCard } from '../../_paypal.js'
import { price, show, keyOn, passFor, readPass, holder, setCookie, ownerRef, sameText } from '../../_boxwindow.js'

const STUDIO = '/box-window-studio/'
const json = (v, status = 200) => Response.json(v, { status, headers: { 'cache-control': 'no-store' } })
const go = (to, cookie) => new Response(null, { status: 302, headers: { location: to, 'cache-control': 'no-store', ...(cookie ? { 'set-cookie': cookie } : {}) } })
const now = () => new Date().toISOString()
const REF = /^bw[0-9a-f]{18}$/

export async function onRequest(context) {
  const { request, env, params } = context
  const url = new URL(request.url), what = [].concat(params.path || []).join('/'), m = request.method
  const open = cardOn(env) && keyOn(env) && !!env.TASKS
  try {
    if (what === 'status' && m === 'GET') {
      const ref = keyOn(env) ? await holder(env, request) : null
      return json({ open, paid: !!ref, price: show(price(env)), key: ref ? url.origin + '/api/box-window/key?k=' + encodeURIComponent(await passFor(env, ref)) : null })
    }
    if (what === 'buy' && m === 'POST') {
      if (!open) return json({ error: 'off' }, 503)
      const from = request.headers.get('origin')
      if (from && from !== url.origin) return json({ error: 'origin' }, 403)
      const p = price(env), ref = 'bw' + crypto.randomUUID().replace(/-/g, '').slice(0, 18)
      const o = await startCard(env, { ref, amount: p.amount, cur: p.cur, what: 'Box Window GP studio', back: `${url.origin}/api/box-window/back?ref=${ref}` })
      if (o.error) return json({ error: o.error }, 502)
      await env.TASKS.prepare('INSERT INTO bw_pass (ref, order_id, amount, cur, status, at, country) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .bind(ref, o.id, p.amount, p.cur, 'new', now(), request.cf?.country || null).run()
      return json({ url: o.url })
    }
    if (what === 'back' && m === 'GET') {
      if (url.searchParams.get('pp') === 'cancel') return go(STUDIO + '?pay=cancel')
      const ref = url.searchParams.get('ref') || ''
      const row = REF.test(ref) && open ? await env.TASKS.prepare('SELECT * FROM bw_pass WHERE ref = ?').bind(ref).first() : null
      if (!row || row.status === 'revoked' || row.status === 'declined') return go(STUDIO + '?pay=no')
      if (row.status === 'paid') return go(STUDIO + '?pay=ok', setCookie(await passFor(env, ref)))
      // the order id comes from our row, never from the address PayPal sent the buyer back with
      const r = await finishCard(env, row.order_id, { ref, amount: row.amount, cur: row.cur })
      if (r.ok) {
        await env.TASKS.prepare("UPDATE bw_pass SET status = 'paid', capture = ?, paid_at = ? WHERE ref = ? AND status = 'new'").bind(r.capture, now(), ref).run()
        return go(STUDIO + '?pay=ok', setCookie(await passFor(env, ref)))
      }
      if (r.final) {
        await env.TASKS.prepare("UPDATE bw_pass SET status = 'declined' WHERE ref = ? AND status = 'new'").bind(ref).run()
        return go(STUDIO + '?pay=no')
      }
      return go(STUDIO + '?pay=wait&ref=' + ref)
    }
    if (what === 'key' && m === 'GET') {
      const k = url.searchParams.get('k') || ''
      return (await readPass(env, k)) ? go(STUDIO, setCookie(k)) : go(STUDIO + '?pay=no')
    }
    if (what === 'pass' && m === 'GET') {
      if (!keyOn(env) || !env.OWNER_PASS || !sameText(url.searchParams.get('k') || '', env.OWNER_PASS)) return go(STUDIO)
      return go(STUDIO, setCookie(await passFor(env, await ownerRef(env))))
    }
    if (what === 'hook' && m === 'POST') return hook(request, env)
  } catch {
    return what === 'back' ? go(STUDIO + '?pay=wait&ref=' + encodeURIComponent(url.searchParams.get('ref') || '')) : json({ error: 'server' }, 500)
  }
  return json({ error: 'not found' }, 404)
}

const ppBase = (env) => env.PAYPAL_API || 'https://api-m.paypal.com'
async function ppToken(env) {
  const r = await fetch(ppBase(env) + '/v1/oauth2/token', { method: 'POST', body: 'grant_type=client_credentials',
    headers: { authorization: 'Basic ' + btoa(`${env.PAYPAL_CLIENT_ID}:${env.PAYPAL_SECRET}`), 'content-type': 'application/x-www-form-urlencoded' } })
  if (!r.ok) throw new Error('paypal token ' + r.status)
  return (await r.json()).access_token
}

async function hook(request, env) {
  if (!env.PAYPAL_WEBHOOK_ID || !env.TASKS || !cardOn(env)) return json({ error: 'off' }, 404)
  let ev
  try { ev = await request.json() } catch { return json({ error: 'bad' }, 400) }
  const h = (k) => request.headers.get(k)
  const r = await fetch(ppBase(env) + '/v1/notifications/verify-webhook-signature', { method: 'POST',
    headers: { authorization: 'Bearer ' + (await ppToken(env)), 'content-type': 'application/json' },
    body: JSON.stringify({ auth_algo: h('paypal-auth-algo'), cert_url: h('paypal-cert-url'), transmission_id: h('paypal-transmission-id'),
      transmission_sig: h('paypal-transmission-sig'), transmission_time: h('paypal-transmission-time'), webhook_id: env.PAYPAL_WEBHOOK_ID, webhook_event: ev }) })
  const v = await r.json().catch(() => ({}))
  if (v.verification_status !== 'SUCCESS') return json({ error: 'unverified' }, 400)
  if (!['PAYMENT.CAPTURE.REFUNDED', 'PAYMENT.CAPTURE.REVERSED'].includes(ev.event_type)) return json({ ok: true })
  const res = ev.resource || {}
  const up = (res.links || []).find((l) => l.rel === 'up' && /\/captures\//.test(l.href || ''))
  const capture = up ? up.href.split('/captures/')[1].split(/[/?]/)[0] : ev.resource_type === 'capture' ? res.id : null
  if (capture) await env.TASKS.prepare("UPDATE bw_pass SET status = 'revoked' WHERE capture = ?").bind(capture).run()
  return json({ ok: true, capture })
}
