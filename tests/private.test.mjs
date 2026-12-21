import assert from 'node:assert'
import { readFileSync } from 'node:fs'
import { HEADERS, unlisted } from '../functions/_private.js'
import { onRequest as gate } from '../functions/box-window-studio/_middleware.js'
import { ownerRef, passFor } from '../functions/_boxwindow.js'
import { handle as invoice } from '../functions/api/pay/invoice.js'
import { handle as agree } from '../functions/api/agree.js'

const H = 'https://hongdam.net'
const kv = (o) => ({ get: async (k, type) => (o === 'down' ? Promise.reject(new Error('down')) : k in o ? (type === 'json' ? JSON.parse(o[k]) : o[k]) : null) })
const RT_LIMIT = kv({
  'private:pages/invoice/a-1.html': '<p>invoice', 'private:pages/agreement/b-2.html': '<p>agreement', 'private:pages/box-window-studio/pit.html': '<p>pit',
  'private:data/invoices.json': '{"a-1":{"number":"A","baht":5,"mail":""}}', 'private:data/agreements.json': '{"b-2":{"title":"B"}}' })
const call = (fn, path, env = { RT_LIMIT }, init = {}) => fn({ env, request: new Request(H + path, init), next: async () => new Response('site 404', { status: 404 }) })
const inv = unlisted('invoice'), agr = unlisted('agreement')

// the headers of docs/_headers, which static pages get
const rules = {}
let at
for (const l of readFileSync(new URL('../docs/_headers', import.meta.url), 'utf8').split('\n')) {
  if (/^\//.test(l)) rules[at = l.trim()] = {}
  else if (/^\s+[A-Z][\w-]*:/.test(l)) { const i = l.indexOf(':'); rules[at][l.slice(0, i).trim()] = l.slice(i + 1).trim() }
}
assert.deepEqual(HEADERS, rules['/*'])

// a client page at its address, noindex and not cached
let r = await call(inv, '/invoice/a-1/')
assert.equal(r.status, 200); assert.equal(await r.text(), '<p>invoice')
assert.match(r.headers.get('x-robots-tag'), /noindex/); assert.equal(r.headers.get('cache-control'), 'no-store')
assert.equal(r.headers.get('content-security-policy'), rules['/*']['Content-Security-Policy'])
assert.equal(await (await call(agr, '/agreement/b-2/')).text(), '<p>agreement')
r = await call(inv, '/invoice/a-1?x=1'); assert.equal(r.status, 308); assert.equal(r.headers.get('location'), H + '/invoice/a-1/?x=1')
assert.equal((await call(inv, '/invoice/a-1/index.html')).status, 308)

// any other address is the site's own 404, and one kind never opens another
for (const p of ['/invoice/', '/invoice/nope', '/invoice/nope/', '/invoice/b-2/', '/invoice/../agreement/b-2/', '/invoice/%2e%2e%2fagreement%2fb-2/', '/invoice/a-1/x']) assert.equal((await call(inv, p)).status, 404, p)
assert.equal((await call(inv, '/invoice/a-1/', { RT_LIMIT: kv('down') })).status, 503)

// studio: nothing without a pass, the page with one
const env = { RT_LIMIT, BW_KEY: 'k'.repeat(32), OWNER_PASS: 'word' }
const cookie = 'bw_pass=' + await passFor(env, await ownerRef(env)), as = { headers: { cookie } }
r = await call(gate, '/box-window-studio/pit/', env); assert.equal(r.status, 302); assert.equal(r.headers.get('location'), H + '/box-window-studio/?buy=1')
assert.equal((await call(gate, '/box-window-studio/pit', env)).status, 402)
r = await call(gate, '/box-window-studio/pit/', env, as)
assert.equal(await r.text(), '<p>pit'); assert.equal(r.headers.get('cache-control'), 'private, no-store')
assert.equal(r.headers.get('permissions-policy'), rules['/box-window-studio/:page/*']['Permissions-Policy'])
assert.equal((await call(gate, '/box-window-studio/pit', env, as)).status, 308)
assert.equal((await call(gate, '/box-window-studio/drive/', env, as)).status, 503)

// the slip check and the signing read their amounts and words from the same store
const j = async (x) => (await x).json()
const S = { RT_LIMIT, SLIPOK_KEY: 'k', SLIPOK_BRANCH: 'b' }
assert.equal((await j(invoice(new Request(H + '/api/pay/invoice?slug=a-1'), S))).on, true)
assert.equal((await j(invoice(new Request(H + '/api/pay/invoice?slug=zz'), S))).on, false)
assert.equal((await j(invoice(new Request(H + '/api/pay/invoice?slug=a-1'), { ...S, RT_LIMIT: kv('down') }))).on, false)
assert.equal((await j(invoice(new Request(H + '/api/pay/invoice', { method: 'POST', body: new FormData() }), { ...S, RT_LIMIT: kv('down') }))).why, 'service')
const TASKS = { prepare: () => ({ bind: () => ({ first: async () => null }) }) }
assert.deepEqual(await j(agree(new Request(H + '/api/agree?slug=b-2'), { RT_LIMIT, TASKS })), { ok: true, signed: false })
assert.equal((await agree(new Request(H + '/api/agree?slug=b-2'), { RT_LIMIT: kv('down'), TASKS })).status, 503)

console.log('private: ok')
