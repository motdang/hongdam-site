// The studio's home page is the sales page; every other studio file needs a pass (functions/_boxwindow.js).
import { holder } from '../_boxwindow.js'

export async function onRequest(context) {
  const { request, env } = context, url = new URL(request.url), p = url.pathname
  if (p === '/box-window-studio/' || p === '/box-window-studio/index.html' || p === '/box-window-studio') return context.next()
  if (await holder(env, request).catch(() => null)) {
    const r = await context.next(), out = new Response(r.body, r)
    out.headers.set('cache-control', 'private, no-store')
    return out
  }
  if (p.endsWith('/') || p.endsWith('.html')) return Response.redirect(url.origin + '/box-window-studio/?buy=1', 302)
  return new Response('A studio pass is needed.', { status: 402, headers: { 'cache-control': 'no-store' } })
}
