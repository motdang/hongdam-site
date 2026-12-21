/**
 * Pages and data kept out of this public repo: client invoices and agreements, and the paid studio pages.
 * They sit in KV RT_LIMIT under 'private:<path>', put there by tools/private_pages.py from private/ (not in git).
 */
export const stored = async (env, path, type = 'text') => (env.RT_LIMIT ? env.RT_LIMIT.get('private:' + path, type) : null)

// docs/_headers covers static files only, so these repeat its /* block; tests/private.test.mjs compares the two.
export const HEADERS = {
  'X-Robots-Tag': 'notranslate',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'X-Frame-Options': 'SAMEORIGIN',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), hid=(), bluetooth=(), midi=(), magnetometer=(), gyroscope=(), accelerometer=(), display-capture=(), browsing-topics=()',
  'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self' https://cloudflareinsights.com; frame-src https://drive.google.com; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'",
}

/** The stored page as a response, or null when there is none. */
export async function privatePage(env, path, headers = {}) {
  const html = await stored(env, `pages/${path}.html`)
  return html == null ? null : new Response(html, { headers: { ...HEADERS, 'Content-Type': 'text/html; charset=utf-8',
    'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'Cache-Control': 'no-store', ...headers } })
}

export const busy = () => new Response('This page is not answering. Try again in a minute.', { status: 503,
  headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', 'retry-after': '60' } })

/** The handler for /<kind>/<slug>/: the stored page, or the site's own 404 for any other address. */
export const unlisted = (kind) => async (context) => {
  const { request, env } = context, url = new URL(request.url)
  const m = url.pathname.match(/^\/[a-z]+\/([a-z0-9-]{1,80})(\/|\/index\.html)?$/)
  if (!m || (request.method !== 'GET' && request.method !== 'HEAD')) return context.next()
  let page
  try { page = await privatePage(env, `${kind}/${m[1]}`, { 'X-Robots-Tag': 'notranslate, noindex, nofollow' }) } catch { return busy() }
  if (!page) return context.next()
  return m[2] === '/' ? page : Response.redirect(`${url.origin}/${kind}/${m[1]}/${url.search}`, 308)
}
