/**
 * Box Window GP studio pass. One PayPal payment (functions/_paypal.js) buys a pass: the order's ref, signed with
 * BW_KEY, in an HttpOnly cookie. A pass opens /box-window-studio/ while its row in bw_pass (D1 TASKS) is paid; a
 * refund or reversal reported by PayPal's webhook marks the row revoked. OWNER_PASS gives the owner and testers a
 * pass with no payment; changing OWNER_PASS or BW_KEY ends the passes made from it.
 */
export const price = (env) => ({ amount: String(env.BW_PRICE || '9'), cur: env.BW_CUR || 'USD' })
export const show = ({ amount, cur }) => ({ USD: 'US$', EUR: '€', THB: '฿' }[cur] || cur + ' ') + amount
export const keyOn = (env) => typeof env.BW_KEY === 'string' && env.BW_KEY.length >= 16

const enc = new TextEncoder()
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
async function mac(key, text) {
  const k = await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return b64(await crypto.subtle.sign('HMAC', k, enc.encode(text)))
}
function same(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false
  let d = 0
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return d === 0
}
export const sameText = same

export async function ownerRef(env) { return env.OWNER_PASS ? 'owner-' + (await mac(env.OWNER_PASS, 'bw-owner')).slice(0, 10) : null }
export async function passFor(env, ref) { return ref + '.' + (await mac(env.BW_KEY, 'bw1:' + ref)) }
export async function readPass(env, value) {
  if (!keyOn(env) || typeof value !== 'string') return null
  const i = value.lastIndexOf('.')
  if (i < 1) return null
  const ref = value.slice(0, i)
  return same(await mac(env.BW_KEY, 'bw1:' + ref), value.slice(i + 1)) ? ref : null
}
export const cookieOf = (request) => {
  for (const part of (request.headers.get('cookie') || '').split(/;\s*/)) {
    const j = part.indexOf('=')
    if (j > 0 && part.slice(0, j) === 'bw_pass') return part.slice(j + 1)
  }
  return null
}
export const setCookie = (pass) => `bw_pass=${pass}; Path=/; Max-Age=315360000; HttpOnly; Secure; SameSite=Lax`

/** The ref of a good pass in this request's cookie, or null. */
export async function holder(env, request) {
  const ref = await readPass(env, cookieOf(request))
  if (!ref) return null
  if (ref.startsWith('owner-')) return ref === (await ownerRef(env)) ? ref : null
  if (!env.TASKS) return null
  const row = await env.TASKS.prepare('SELECT status FROM bw_pass WHERE ref = ?').bind(ref).first()
  return row && row.status === 'paid' ? ref : null
}
