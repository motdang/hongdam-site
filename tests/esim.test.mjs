import assert from 'node:assert'
import { nine, priceOf, plansFor, issue, parts, FX, onRequest } from '../functions/api/esim/[[path]].js'
import { COUNTRIES } from '../functions/_esim_data.js'
import { SERVICES } from '../functions/_services.js'

// prices: cost in US$ at FX, plus the fee, up to a number ending in 9
assert.equal(nine(205), 209); assert.equal(nine(199), 199); assert.equal(nine(200), 209); assert.equal(nine(1), 9)
assert.equal(priceOf(2.5, 100), nine(Math.ceil(2.5 * FX) + 100))
assert.ok(priceOf(0.1, 50) % 10 === 9)
// the fee walks with the other services, opening at ฿100
assert.deepEqual([SERVICES['esim-fee'].open, SERVICES['esim-fee'].floor, SERVICES['esim-fee'].ceiling], [100, 50, 300])
// every country has an English name; a region without the account's code sells by card only
for (const [id, c] of Object.entries(COUNTRIES)) assert.ok(c.en, id)
assert.equal(COUNTRIES.JP.code, 'JP')

// plans: fixed data up to 30 days, the cheapest of each size and length, cheapest first, at most 8
const list = [
  { code: 'a', gb: 5, days: 15, usd: 3 }, { code: 'b', gb: 5, days: 15, usd: 2.5 }, { code: 'c', gb: 1, days: 7, usd: 0.8 },
  { code: 'd', gb: 0, days: 1, usd: 1 }, { code: 'e', gb: 20, days: 90, usd: 9 }, { code: 'f', gb: 100, days: 30, usd: 20 },
]
const V = { plans: async (env, code) => (code === 'JP' ? list : []) }
const ps = await plansFor({}, V, 'JP', 100)
assert.deepEqual(ps.map((p) => p.code), ['c', 'b'])
assert.equal(ps[1].price, priceOf(2.5, 100))
assert.deepEqual(await plansFor({}, V, 'asia', 100), [])

// issue: paid → ordering → ordered → issued, once; a failed order says why and can be tried again
function stand() {
  const rows = new Map()
  const db = { prepare: (sql) => ({ bind: (...a) => ({
    run: async () => {
      const ref = a[a.length - 1], e = rows.get(ref)
      if (sql.includes("state = 'ordering'")) { if (e && ['paid', 'failed'].includes(e.state)) { e.state = 'ordering'; e.why = null; return { meta: { changes: 1 } } } return { meta: { changes: 0 } } }
      if (sql.includes("state = 'ordered', vendor_order")) { e.state = 'ordered'; e.vendor_order = a[0]; return { meta: { changes: 1 } } }
      if (sql.includes("state = 'failed'")) { e.state = 'failed'; e.why = a[0]; return { meta: { changes: 1 } } }
      if (sql.includes("state = 'issued'")) { if (e.state !== 'ordered') return { meta: { changes: 0 } }; Object.assign(e, { state: 'issued', iccid: a[0], lpa: a[1] }); return { meta: { changes: 1 } } }
      return { meta: { changes: 0 } }
    },
    first: async () => rows.get(a[0]) }) }) }
  return { rows, env: { TASKS: db } }
}
const now = () => {}
let bought = 0, asked = 0
const V2 = {
  order: async (env, plan, ref) => { bought++; assert.equal(ref, 'HD-AAAAAA'); return 'B2026' },
  get: async (env, no) => (++asked < 2 ? null : { iccid: '8988', lpa: 'LPA:1$rsp.example.net$CODE-1' }),
}
const s1 = stand()
s1.rows.set('HD-AAAAAA', { ref: 'HD-AAAAAA', state: 'paid', plan: 'b', cost_usd: 2.5 })
const out = await issue(s1.env, V2, { ...s1.rows.get('HD-AAAAAA') }, { waits: [1, 1], sleep: async () => now() })
assert.equal(out.state, 'issued'); assert.equal(bought, 1); assert.equal(s1.rows.get('HD-AAAAAA').lpa, 'LPA:1$rsp.example.net$CODE-1')
// asked again for the same paid order: no second purchase
await issue(s1.env, V2, { ...s1.rows.get('HD-AAAAAA'), state: 'paid' }, { waits: [], sleep: async () => {} })
assert.equal(bought, 1)
const s2 = stand()
s2.rows.set('HD-AAAAAA', { ref: 'HD-AAAAAA', state: 'paid', plan: 'b', cost_usd: 2.5 })
const failed = await issue(s2.env, { order: async () => { throw new Error('balance too low') } }, { ...s2.rows.get('HD-AAAAAA') }, { waits: [] })
assert.equal(failed.state, 'failed'); assert.equal(s2.rows.get('HD-AAAAAA').why, 'balance too low')
const again = await issue(s2.env, V2, { ...s2.rows.get('HD-AAAAAA') }, { waits: [1], sleep: async () => {} })
assert.equal(again.state, 'issued')

// the LPA string's parts, for typing in by hand
assert.deepEqual(parts('LPA:1$rsp.example.net$CODE-1'), { lpa: 'LPA:1$rsp.example.net$CODE-1', smdp: 'rsp.example.net', code: 'CODE-1' })
assert.equal(parts('nonsense').smdp, '')

// the endpoint without the wholesale account's keys: off, plans refused, orders refused
const call = async (method, path, body, env = {}) => {
  const url = 'https://hongdam.net/api/esim' + (path ? '/' + path : '')
  const req = new Request(url, { method, headers: { 'content-type': 'application/json', origin: 'https://hongdam.net' }, body: body ? JSON.stringify(body) : undefined })
  const r = await onRequest({ request: req, env, params: { path: path ? path.split('?')[0].split('/') : [] }, waitUntil: () => {} })
  return [r.status, await r.json()]
}
assert.deepEqual((await call('GET', ''))[1], { on: false, slip: false })
assert.equal((await call('GET', 'plans?c=JP'))[0], 503)
assert.equal((await call('GET', 'plans?c=XX'))[0], 400)
assert.equal((await call('POST', '', { c: 'JP', plan: 'b', contact: 'line-id' }))[0], 503)
assert.equal((await call('POST', '', { c: 'JP' }, { TASKS: {} }))[1].why, 'off')
console.log('esim: ok')
