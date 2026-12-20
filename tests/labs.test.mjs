// motdang.net/labs/ sends its requests to /api/contact (NaN, 2026-12-12): the same ticket and mail as hongdam.net's own.
import test from 'node:test'
import assert from 'node:assert/strict'
import { onRequestPost, onRequestOptions } from '../functions/api/contact.js'

const ask = (origin, body) => new Request('https://hongdam.net/api/contact', { method: 'POST', headers: { 'content-type': 'application/json', ...(origin ? { origin } : {}) }, body: JSON.stringify(body) })
const env = { WHEEL_SHOP_KEY: 'k' }
const run = async (origin, body) => {
  const sent = [], was = globalThis.fetch
  globalThis.fetch = async (u, o) => { sent.push(JSON.parse(o.body)); return new Response('{"ok":true}') }
  try { const r = await onRequestPost({ request: ask(origin, body), env }); return { r, j: await r.json(), sent } } finally { globalThis.fetch = was }
}
const body = { service: 'Labs: Machine Aquarium · Commission', message: 'One for our lobby', line: 'amy', reply: 'line', page: '/labs/machine-aquarium/', lang: 'th', via: 'labs.amy' }

test('Labs may read the answer, its page and its word ride along', async () => {
  const { r, j, sent } = await run('https://motdang.net', body)
  assert.equal(r.headers.get('access-control-allow-origin'), 'https://motdang.net')
  assert.ok(j.ok); assert.match(j.ref, /^Q-/)
  assert.match(sent[0].body, /https:\/\/motdang\.net\/labs\/machine-aquarium\//)
  assert.match(sent[0].notes, /Came by: labs\.amy/)
})
test('another site gets no cross-site answer; hongdam.net is as before', async () => {
  assert.equal((await run('https://example.com', body)).r.headers.get('access-control-allow-origin'), null)
  const own = await run('', { ...body, via: undefined, page: '/buy/' })
  assert.match(own.sent[0].body, /https:\/\/hongdam\.net\/buy\//); assert.ok(!/Came by/.test(own.sent[0].notes))
})
test('the browser may ask first', () => {
  const q = (o) => onRequestOptions({ request: new Request('https://hongdam.net/api/contact', { method: 'OPTIONS', headers: { origin: o } }) })
  assert.equal(q('https://motdang.net').headers.get('access-control-allow-origin'), 'https://motdang.net')
  assert.equal(q('https://example.com').headers.get('access-control-allow-origin'), null)
})
