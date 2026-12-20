// esim.js — hongdam.net/esim (her ask 2026-10-24: "a way for a user to download a digital sim directly,
// right on the spot, with us collecting a small revenue every time it happens").
// Page data: <script type="application/json" id="esim"> written by tools/build_esim.py.
// Two ways to buy. On the spot: /api/esim sells a plan from the wholesale account, paid by PromptPay and
// checked by SlipOK, and this page shows the eSIM to install. By card: the country's page on Airalo through
// Hongdam's paid link. The on-the-spot part shows only while /api/esim says it is on.
import { promptPayPayload } from '/pay/promptpay.js'
import { qrToSvg } from '/pay/qr.js'

const D = JSON.parse(document.getElementById('esim').textContent)
const T = D.ui
const $ = (s, r = document) => r.querySelector(s)
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const baht = (n) => `<span class="amt amt-th">฿${Number(n).toLocaleString('en-US')}</span>`
const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v) } catch { return null } }
const fill = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => (k in o ? o[k] : `{${k}}`))
const api = async (path, opts) => { try { return await (await fetch('/api/esim' + path, opts)).json() } catch { return { ok: false, why: 'service' } } }
const errOf = (j) => T.err[j.why] || T.err.service

const root = $('#esim-app')
const sel = $('#esim-c')
const nameOf = (c) => c.n

let status = { on: false, slip: false }

// The country list: the last one picked comes back.
sel.innerHTML = `<option value="">${esc(T.pick)}</option>` + D.countries.map((c) => `<option value="${esc(c.id)}">${esc(nameOf(c))}</option>`).join('')
const was = store('esim-c')
if (was && D.countries.some((c) => c.id === was)) sel.value = was

function cardWay(c) {
  const box = $('#esim-card')
  if (!c) { box.hidden = true; return }
  box.hidden = false
  box.innerHTML = c.airalo
    ? `<h3>${esc(T.cardH)}</h3><p>${esc(fill(T.card, { country: nameOf(c) }))}</p>
<p><a class="btn" href="${esc(c.airalo)}" rel="sponsored nofollow noopener" target="_blank">${esc(fill(T.cardBtn, { country: nameOf(c) }))}</a></p>
<p class="note">${esc(T.paidLink)}</p>`
    : `<h3>${esc(T.cardH)}</h3><p>${esc(fill(T.none, { country: nameOf(c) }))}</p><p><a class="btn alt" href="${esc(D.lineUrl)}">LINE @964yxgnk</a></p>`
}

async function plans(c) {
  const box = $('#esim-plans')
  if (!c || !status.on) { box.hidden = true; return }
  box.hidden = false
  box.innerHTML = `<h2>${esc(T.plansH)}</h2><p role="status">${esc(T.loading)}</p>`
  const j = await api('/plans?c=' + encodeURIComponent(c.id))
  if (sel.value !== c.id) return
  if (!j.ok || !j.plans.length) { box.innerHTML = `<h2>${esc(T.plansH)}</h2><p>${esc(j.ok ? T.noPlans : errOf(j))}</p>`; return }
  box.innerHTML = `<h2 id="esim-ph">${esc(T.plansH)}</h2><p class="note">${esc(T.plansNote)}</p>
<form id="esim-f"><fieldset aria-labelledby="esim-ph">${j.plans.map((p, i) =>
    `<label class="opt"><input type="radio" name="plan" value="${esc(p.code)}"${i ? '' : ' checked'}> <span>${esc(fill(T.plan, { gb: p.gb, days: p.days }))}</span> <b>${baht(p.price)}</b></label>`).join('')}</fieldset>
<label class="field">${esc(T.reach)}<input name="contact" required autocomplete="tel" maxlength="120"></label>
<button class="btn big" type="submit">${esc(T.next)}</button><p id="esim-m" role="status"></p></form><div id="esim-pay" hidden></div>`
  const f = $('#esim-f')
  f.addEventListener('submit', async (e) => {
    e.preventDefault()
    const m = $('#esim-m'), contact = f.elements.contact.value.trim()
    if (contact.length < 3) { m.textContent = T.err.contact; f.elements.contact.focus(); return }
    m.textContent = T.sending
    const o = await api('', { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ c: c.id, plan: f.elements.plan.value, contact, lang: D.lang }) })
    if (!o.ok) { m.textContent = errOf(o); return }
    m.textContent = ''
    f.hidden = true
    // The keep link: this page on this order, before and after paying.
    history.replaceState(null, '', `${location.pathname}?k=${encodeURIComponent(o.k)}`)
    pay(o, $('#esim-pay'))
  })
}

function pay(o, box) {
  box.hidden = false
  const qr = qrToSvg(promptPayPayload({ payeeId: o.promptpay, satang: o.due * 100, merchantName: 'NaNoBotCo', ref: o.ref }),
    { ecl: 'M', border: 4, scale: 6, dark: '#000', light: '#fff', title: `PromptPay ${o.due} THB` })
  box.innerHTML = `<h2>${esc(T.order)} ${esc(o.ref)}</h2>
<p class="tot"><span>${esc(T.payNow)}</span> <b>${baht(o.due)}</b></p>
<section class="way"><h3>${esc(T.pp)}</h3><div class="qr">${qr}</div><p>${esc(T.scan)}</p>
<form id="esim-sf"><label class="field">${esc(T.slip)}<input type="file" name="slip" accept="image/*" required></label><button class="btn" type="submit">${esc(T.slipBtn)}</button></form>
<p id="esim-sm" role="status"></p></section>
<p><a class="btn alt" href="${esc(D.lineUrl)}">${esc(T.msgUs)} · ${esc(o.ref)}</a></p>`
  const sf = $('#esim-sf')
  sf.addEventListener('submit', async (e) => {
    e.preventDefault()
    const m = $('#esim-sm'), file = sf.elements.slip.files[0]
    if (!file) { m.textContent = T.err.nofile; return }
    m.textContent = T.checking
    const fd = new FormData(); fd.append('ref', o.ref); fd.append('slip', file)
    const r = await api('/slip', { method: 'POST', body: fd })
    if (!r.ok) { m.textContent = errOf(r); return }
    sf.hidden = true
    m.textContent = `${T.paid} ${o.ref}`
    show({ ...r, k: o.k })
  })
  box.scrollIntoView({ block: 'start' })
}

// The eSIM, ready to install: one tap on an iPhone, the code to copy on Android, the QR for another screen.
function show(r) {
  const box = $('#esim-mine')
  box.hidden = false
  if (!r.esim) {
    box.innerHTML = `<h2>${esc(T.mineH)}</h2><p role="status">${esc(fill(T.pending, { ref: r.ref || '' }))}</p>`
    if (r.k) setTimeout(() => mine(r.k), 15000)
    box.scrollIntoView({ block: 'start' })
    return
  }
  const s = r.esim
  // One-tap install links, as the wholesale accounts write them: the LPA string as it is (LPA:1$address$code).
  const lpa = String(s.lpa).replace(/[^A-Za-z0-9$.:_-]/g, '')
  const tap = (host) => `https://${host}/esim_qrcode_provisioning?carddata=${lpa}`
  const qr = qrToSvg(s.lpa, { ecl: 'M', border: 4, scale: 6, dark: '#000', light: '#fff', title: 'eSIM' })
  const keep = r.k ? `${location.origin}${location.pathname}?k=${encodeURIComponent(r.k)}` : ''
  const ios = `<section class="way"><h3>iPhone</h3><p><a class="btn big" href="${esc(tap('esimsetup.apple.com'))}">${esc(T.ios)}</a></p><p class="note">${esc(T.iosNote)}</p></section>`
  const android = `<section class="way"><h3>Android</h3><p><a class="btn big" href="${esc(tap('esimsetup.android.com'))}">${esc(T.androidBtn)}</a></p><p class="note">${esc(T.android)}</p>
<p><button class="btn alt" type="button" data-copy="${esc(s.lpa)}">${esc(T.copy)}</button></p></section>`
  box.innerHTML = `<h2>${esc(T.mineH)}</h2>
<p class="kicker">${esc(r.plan || '')}${r.ref ? ` · <b>${esc(r.ref)}</b>` : ''}</p>
${/android/i.test(navigator.userAgent) ? android + ios : ios + android}
<section class="way"><h3>${esc(T.qrH)}</h3><div class="qr">${qr}</div>
<p class="note">${esc(fill(T.manual, { smdp: s.smdp, code: s.code }))}</p></section>
<p>${esc(T.land)}</p>
${s.left ? `<p class="note">${esc(fill(T.left, s.left))}</p>` : ''}
${keep ? `<p class="note">${esc(T.keep)} <a href="${esc(keep)}">${esc(keep)}</a></p>` : ''}
<p><a class="btn alt" href="${esc(D.lineUrl)}">${esc(T.msgUs)}${r.ref ? ` · ${esc(r.ref)}` : ''}</a></p>`
  box.scrollIntoView({ block: 'start' })
}

async function mine(k) {
  const r = await api('/k/' + encodeURIComponent(k))
  const box = $('#esim-mine')
  if (!r.ok) { box.hidden = false; box.innerHTML = `<p>${esc(errOf(r))}</p>`; return }
  // Ordered, not paid yet: the payment box again.
  if (r.state === 'booked') { pay({ ...r, k }, box); return }
  show({ ...r, k })
}

document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-copy]'); if (!b) return
  try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = T.copied } catch { b.textContent = b.dataset.copy }
})

function picked() {
  const c = D.countries.find((x) => x.id === sel.value)
  if (c) store('esim-c', c.id)
  cardWay(c)
  plans(c)
}
sel.addEventListener('change', picked)

const k = new URLSearchParams(location.search).get('k')
api('').then((s) => {
  status = s && typeof s.on === 'boolean' ? s : { on: false }
  document.body.classList.toggle('esim-on', !!status.on)
  if (k) mine(k)
  picked()
})
root.hidden = false
