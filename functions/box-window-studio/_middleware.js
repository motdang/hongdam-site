// The studio's home page is the sales page; every other studio file needs a pass (functions/_boxwindow.js).
// The paid pages are not in this public repo: functions/_private.js reads them from KV.
import { holder } from '../_boxwindow.js'
import { privatePage, busy, HEADERS } from '../_private.js'

const PAID = /^\/box-window-studio\/(pit|drive|duel)(\/|\/index\.html)?$/
const MOTION = HEADERS['Permissions-Policy'].replace('gyroscope=()', 'gyroscope=(self)').replace('accelerometer=()', 'accelerometer=(self)')

export async function onRequest(context) {
  const { request, env } = context, url = new URL(request.url), p = url.pathname
  if (p === '/box-window-studio/' || p === '/box-window-studio/index.html' || p === '/box-window-studio') return context.next()
  if (await holder(env, request).catch(() => null)) {
    const m = p.match(PAID)
    if (m && m[2] !== '/') return Response.redirect(`${url.origin}/box-window-studio/${m[1]}/${url.search}`, 308)
    if (m) return (await privatePage(env, `box-window-studio/${m[1]}`, { 'Permissions-Policy': MOTION, 'Cache-Control': 'private, no-store' }).catch(() => null)) || busy()
    const r = await context.next(), out = new Response(r.body, r)
    out.headers.set('cache-control', 'private, no-store')
    return out
  }
  if (p.endsWith('/') || p.endsWith('.html')) return Response.redirect(url.origin + '/box-window-studio/?buy=1', 302)
  return new Response('A studio pass is needed.', { status: 402, headers: { 'cache-control': 'no-store' } })
}
