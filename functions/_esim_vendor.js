/**
 * The wholesale eSIM account behind hongdam.net/esim. One adapter per account kind, each with:
 *   plans(env, code)            [{code, gb, days, usd}] for a country or region code
 *   order(env, plan, ref)       the account's order number; ref is the Hongdam order, sent as its transaction id
 *   get(env, order)             {iccid, lpa} once the profile is ready, else null
 *   usage(env, order)           {gb, until}: data left and the last day, or null
 *   balance(env)                US$ left on the account, or null when the account does not say
 * vendorOf(env) picks the adapter whose key is set on the Pages project; none set, no on-the-spot sales.
 */

// eSIM Access (esimaccess.com, Hong Kong; docs.esimaccess.com, read 2026-10-24). Key: ESIMACCESS_CODE, the
// access code from the console, sent as RT-AccessCode. Prices and balances come in 1/10,000 US$, volumes in
// bytes. Profiles come back within about 30 seconds of an order; until then the query answers 200010. The
// transaction id makes an order idempotent: the same ref twice is one order.
const EA = 'https://api.esimaccess.com/api/v1/open'
const GB = 1024 ** 3

async function eaCall(env, path, body) {
  const r = await fetch(EA + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'RT-AccessCode': env.ESIMACCESS_CODE },
    body: JSON.stringify(body || {}),
  })
  const j = await r.json().catch(() => null)
  if (!j || !j.success) throw new Error(`${path}: ${j?.errorCode || r.status} ${j?.errorMsg || ''}`.trim())
  return j.obj || {}
}

export const esimAccess = {
  name: 'esimaccess',
  async plans(env, code) {
    const o = await eaCall(env, '/package/list', { locationCode: code, type: 'BASE' })
    return (o.packageList || [])
      .filter((p) => !/daily/i.test(p.slug || '') && (p.durationUnit || 'DAY').toUpperCase() === 'DAY')
      .map((p) => ({ code: `${p.packageCode}~${p.slug || ''}`, gb: Math.round((p.volume / GB) * 10) / 10, days: p.duration, usd: p.price / 10000 }))
      .filter((p) => p.gb >= 1)
  },
  async order(env, plan, ref) {
    const [packageCode, slug] = String(plan).split('~')
    // No price sent: the account charges today's, so a wholesale change since the list was read is not a failed order.
    const o = await eaCall(env, '/esim/order', { transactionId: ref, packageInfoList: [{ packageCode, ...(slug ? { slug } : {}), count: 1 }] })
    if (!o.orderNo) throw new Error('order: no order number')
    return o.orderNo
  },
  async get(env, orderNo) {
    let o
    try { o = await eaCall(env, '/esim/query', { orderNo, pager: { pageNum: 1, pageSize: 5 } }) } catch (e) { if (/200010/.test(e.message)) return null; throw e }
    const s = (o.esimList || [])[0]
    return s && s.ac ? { iccid: s.iccid, lpa: s.ac } : null
  },
  async usage(env, orderNo) {
    const o = await eaCall(env, '/esim/query', { orderNo, pager: { pageNum: 1, pageSize: 5 } })
    const s = (o.esimList || [])[0]
    if (!s || !(s.totalVolume > 0)) return null
    return { gb: Math.max(0, Math.round(((s.totalVolume - (s.orderUsage || 0)) / GB) * 10) / 10), until: String(s.expiredTime || '').slice(0, 10) }
  },
  async balance(env) {
    const o = await eaCall(env, '/balance/query', {})
    return typeof o.balance === 'number' ? o.balance / 10000 : null
  },
}

export function vendorOf(env) {
  if (env && env.ESIMACCESS_CODE) return esimAccess
  return null
}
