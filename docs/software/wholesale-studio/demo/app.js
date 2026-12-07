'use strict'
/* Wholesale Studio: screens and events. Records and checks: model.js. Undo: journal.js. Files: xlsx.js, pdftable.js. */
const S = Studio, J = StudioJournal, X = StudioXLSX, P = StudioPDF, C = StudioCrypt, WORDS = globalThis.STUDIO_WORDS
const EDITION = globalThis.STUDIO_EDITION || { kind: 'full' }
const $ = (id) => document.getElementById(id)
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const KEY = 'wholesale-studio-local-v1', PREFS = 'wholesale-studio-prefs', PAGE_ROWS = 200
const KINDS = ['products', 'customers', 'suppliers'], ONE = { products: 'product', customers: 'customer', suppliers: 'supplier' }
const PAGES = ['home', ...KINDS, 'search', 'settings', 'bin', 'history', 'privacy']
const NAV = ['home', ...KINDS, 'settings', 'bin', 'history', 'privacy']

// ---- preferences of this browser (view, language): a convenience, the app works without them ----
const prefs = (() => { try { return JSON.parse(localStorage.getItem(PREFS)) || {} } catch { return {} } })()
const savePrefs = () => { try { localStorage.setItem(PREFS, JSON.stringify(prefs)) } catch { /* fine */ } }
const LANGS = { en: 'English', th: 'ไทย', my: 'မြန်မာ' }
let lang = prefs.lang || (Object.keys(LANGS).find((l) => (navigator.language || '').toLowerCase().startsWith(l)) || 'en')
// the owner's names (Settings → Names) come before the app's words for lists and fields
const t = (k, v = {}) => String((S.TERM_KEYS.includes(k) && db.terms?.[k]) || (WORDS[lang]?.[k] ?? WORDS.en[k] ?? k)).replace(/\{(\w+)\}/g, (_, x) => (v[x] ?? ''))
const fl = (f) => (f.startsWith('c_') ? (S.customOf(db, KINDS.find((k) => S.customOf(db, k).some((c) => c.key === f)) || 'products').find((c) => c.key === f)?.label || f) : t('f_' + f))
/** The fields a list shows: its own fields, without the built-in ones the owner turned off. */
const shownFields = (k) => S.fieldsOf(db, k).filter((f) => !(db.hidden?.[k] || []).includes(f))
const numField = (k, f) => S.isNum(db, k, f)
const listName = (k) => t(k).toLowerCase ? (lang === 'en' ? t(k).toLowerCase() : t(k)) : t(k)

// ---- workspace ----
const fresh = () => { const b = S.blank(); b.brand.currency = S.localCurrency(navigator.language); return b }
let db = fresh(), journal = J.start(db), page = 'home', storageOK = true, loadFailed = false, loadedRaw = null
let store = null, rev = 0, saveState = 'saved', savedAt = null, globalQ = ''
const narrow = () => window.matchMedia('(max-width: 760px)').matches
const ui = Object.fromEntries(KINDS.map((k) => [k, { q: '', cat: '', sort: '', dir: 'asc', mode: prefs['mode_' + k] || (narrow() ? 'cards' : k === 'products' ? 'sheet' : 'list'), sel: new Set(), limit: PAGE_ROWS }]))

const btn = (action, text, cls = '', extra = '') => `<button type="button" data-action="${action}" class="${cls}" ${extra}>${text}</button>`

// ---- messages ----
let toastTimer
function toast(msg, { undo = false, bad = false } = {}) {
  const el = $('toast')
  el.className = bad ? 'bad' : ''
  el.innerHTML = `<span>${esc(msg)}</span>${undo && journal.past.length ? btn('undo', t('undo'), 'ghost') : ''}`
  el.style.display = 'flex'
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => (el.style.display = 'none'), bad ? 9000 : undo ? 7000 : 3500)
}
function fail(e) {
  if (e && e.demo) return demoModal()
  toast((e && e.message) || String(e), { bad: true })
}

// ---- saving: the change shows at once; the save to this browser follows, one at a time, newest last ----
const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel(StudioStore.nameFor(location)) : null
function showStatus() {
  const el = $('status')
  if (!el) return
  el.className = saveState === 'failed' || loadFailed ? 'bad' : ''
  el.textContent = loadFailed ? t('recovery') : saveState === 'saving' ? t('saving') : saveState === 'failed' ? t('notSaved') : t('saved')
  el.title = savedAt ? t('savedAt', { t: savedAt.toLocaleTimeString() }) : ''
}
let dirty = false, running = false
async function flush() {
  if (running) return
  running = true
  try {
    while (dirty) {
      dirty = false
      let j = journal, trimmed = false
      for (;;) {
        try { rev = await store.save(j, rev); break } catch (e) {
          // a full browser: drop the oldest undo steps and try again
          if (!e.conflict && /quota/i.test(e.name + e.message) && j.past.length) { j = { ...j, past: j.past.slice(Math.ceil(j.past.length / 2)), future: [] }; trimmed = true; continue }
          throw e
        }
      }
      if (trimmed && j.state === journal.state) { journal = j; toast(t('trimmed')) }
      savedAt = new Date(); storageOK = true
      channel?.postMessage({ rev })
    }
    saveState = 'saved'
  } catch (e) {
    dirty = false
    if (e.conflict) { await reload(); toast(t('otherTabLost'), { bad: true }) } else { saveState = 'failed'; storageOK = false; toast(t('saveBlocked', { m: e.message }), { bad: true }) }
  } finally { running = false; showStatus() }
}
function writeJournal(next) {
  if (loadFailed) throw Error(t('storageRead'))
  journal = next; db = next.state
  saveState = 'saving'; dirty = true; showStatus()
  $('undo').disabled = !journal.past.length
  $('redo').disabled = !journal.future.length
  flush()
}
/** Read the stored workspace again (another tab saved). */
async function reload() {
  const r = await store.load()
  rev = r.rev
  journal = r.journal ? J.read(r.journal, S.validateBackup) : J.start(fresh())
  db = journal.state; loadFailed = false
  for (const k of KINDS) for (const id of ui[k].sel) if (!db[k].some((x) => x.id === id)) ui[k].sel.delete(id)
  render()
}
function demoCheck(next) {
  if (EDITION.kind !== 'demo') return
  for (const k of KINDS) if (next[k].length > EDITION.limit && next[k].length > db[k].length) { const e = Error(t('demoLimit', { n: EDITION.limit })); e.demo = true; throw e }
}
function persist(next, label) { demoCheck(next); writeJournal(J.commit(journal, next, label)) }
function reverse(dir) {
  const next = dir === 'undo' ? J.undo(journal) : J.redo(journal)
  if (next === journal) return
  writeJournal(next)
  for (const k of KINDS) for (const id of ui[k].sel) if (!db[k].some((r) => r.id === id)) ui[k].sel.delete(id)
  render()
  toast(t(dir === 'undo' ? 'undone' : 'redone'))
}

// ---- files out ----
function download(name, data, type) {
  const url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type }))
  const a = document.createElement('a')
  a.href = url; a.download = name
  document.body.append(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
const stamp = () => new Date().toISOString().slice(0, 10)
const fileBase = () => (db.brand.name || 'studio').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').toLowerCase() || 'studio'
function backup() {
  if (loadFailed && loadedRaw) return download('studio-recovery.json', loadedRaw, 'application/json')
  download(`${fileBase()}-backup-${stamp()}.json`, JSON.stringify(journal, null, 2), 'application/json')
  toast(t('backupDone'))
}
function lockedBackupModal() {
  modal(t('lockedBackup'), `<form id="lockForm"><p>${esc(t('lockedLead'))}</p><div class="formgrid"><label>${esc(t('password'))}<input type="password" name="pw" minlength="8" required autocomplete="new-password" autofocus></label><label>${esc(t('passwordAgain'))}<input type="password" name="pw2" minlength="8" required autocomplete="new-password"></label></div><p class="note">${esc(t('lockedNote'))}</p><div class="alert" id="formError"></div><div class="foot">${btn('close', esc(t('cancel')), 'secondary')}<button type="submit">${esc(t('lockedSave'))}</button></div></form>`)
}
function unlockModal(obj) {
  return new Promise((done) => {
    modal(t('lockedOpen'), `<form id="unlockForm"><div class="formgrid"><label>${esc(t('password'))}<input type="password" name="pw" required autocomplete="off" autofocus></label></div><div class="alert" id="formError"></div><div class="foot">${btn('close', esc(t('cancel')), 'secondary')}<button type="submit">${esc(t('open'))}</button></div></form>`)
    $('unlockForm').onsubmit = async (e) => {
      e.preventDefault(); e.stopPropagation()
      try { const text = await C.unlock(obj, new FormData(e.target).get('pw')); done(text) } catch (x) { $('formError').textContent = x.message }
    }
    $('dialog').addEventListener('close', () => done(null), { once: true })
  })
}
const xlsxType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
const numCols = (k) => new Set(shownFields(k).map((f, i) => (numField(k, f) ? i : -1)).filter((i) => i >= 0))
const grid = (k, rows) => [shownFields(k).map(fl), ...rows.map((r) => shownFields(k).map((f) => r[f] ?? ''))]
const sheetOf = (k, rows) => ({ name: t(k), rows: grid(k, rows), numeric: numCols(k) })
function exportRows(k, how) {
  const rows = targets(k).map((id) => db[k].find((r) => r.id === id))
  if (how === 'xlsx') download(`${fileBase()}-${k}-${stamp()}.xlsx`, X.write([sheetOf(k, rows)]), xlsxType)
  else if (how === 'csv') download(`${fileBase()}-${k}-${stamp()}.csv`, '﻿' + S.csv(grid(k, rows)), 'text/csv;charset=utf-8')
  else copyText(S.tsv(grid(k, rows)), rows.length)
}
async function copyText(text, n) {
  try { await navigator.clipboard.writeText(text) } catch {
    const ta = document.createElement('textarea'); ta.value = text; document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove()
  }
  toast(t('copied', { n }))
}

// ---- which rows ----
const shownRows = (k) => S.view(db, k, { q: ui[k].q, category: k === 'products' ? ui[k].cat : '', sort: ui[k].sort, dir: ui[k].dir })
/** The rows a tool works on: the ticked ones, or every row shown when none is ticked. */
const targets = (k) => (ui[k].sel.size ? db[k].filter((r) => ui[k].sel.has(r.id)).map((r) => r.id) : shownRows(k).map((r) => r.id))

// ---- numbers ----
const locale = () => ({ th: 'th-TH', my: 'my-MM' }[lang])
function money(v, cur) {
  if (v === '' || v == null) return ''
  try { return new Intl.NumberFormat(locale(), { style: 'currency', currency: cur || db.brand.currency, maximumFractionDigits: 4 }).format(Number(v)) } catch { return cur + ' ' + v }
}
/** A money cell shows at least two decimals: 4.8 → 4.80. */
const shownValue = (k, f, v) => (k === 'products' && (f === 'price' || f === 'cost') && v !== '' && v != null ? Number(v).toFixed(Math.max(2, (String(v).split('.')[1] || '').length)) : v ?? '')
const sameValue = (k, f, stored, typed) => { if (String(stored ?? '') === typed) return true; if (numField(k, f)) { try { return S.parseNumber(typed, f, { neg: f.startsWith('c_') }) === String(stored ?? '') } catch { return false } } return false }
const margin = (r) => (r.price !== '' && r.cost !== '' && Number(r.price) > 0 ? Math.round(((Number(r.price) - Number(r.cost)) / Number(r.price)) * 100) + '%' : '')

// ---- screens ----
/** Black or white text on the owner's colour, whichever reads better (WCAG contrast). */
function onAccent(hex) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  const L = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
  return (L + 0.05) / 0.05 > 1.05 / (L + 0.05) ? '#000' : '#fff'
}
function navigate(p) { if (!PAGES.includes(p)) return; page = p; render(); window.scrollTo(0, 0); document.querySelector('main h1')?.focus?.() }
function render() {
  document.documentElement.style.setProperty('--accent', db.brand.accent)
  document.documentElement.style.setProperty('--on-accent', onAccent(db.brand.accent))
  document.documentElement.lang = lang
  $('brandName').textContent = db.brand.name
  $('brandSubtitle').textContent = db.brand.subtitle
  $('mark').innerHTML = db.brand.logo ? `<img src="${esc(db.brand.logo)}" alt="">` : esc([...(db.brand.name || 'W')][0].toUpperCase())
  $('mark').classList.toggle('logo', !!db.brand.logo)
  document.title = db.brand.name
  $('crumb').textContent = page === 'search' ? t('searchAll') : t(page)
  showStatus()
  $('undo').disabled = loadFailed || !journal.past.length
  $('redo').disabled = loadFailed || !journal.future.length
  $('undo').textContent = t('undo'); $('redo').textContent = t('redo'); $('backup').textContent = t('backup') + ' ↓'
  const gs = $('globalSearch'); gs.placeholder = t('searchAllPh'); gs.setAttribute('aria-label', t('searchAll')); if (document.activeElement !== gs) gs.value = globalQ
  $('nav').innerHTML = NAV.map((k) => btn('nav', esc(t(k)) + (KINDS.includes(k) ? ` <span class="count">${db[k].length}</span>` : k === 'bin' && db.bin?.length ? ` <span class="count">${db.bin.length}</span>` : ''), k === page ? 'active' : '', `data-page="${k}" ${k === page ? 'aria-current="page"' : ''}`)).join('')
  $('demo').innerHTML = EDITION.kind === 'demo' ? `<span>${esc(t('demoBar', { n: EDITION.limit }))}</span> <a class="buy" href="${esc(EDITION.buy)}" target="_top">${esc(t('demoBuy'))}${EDITION.price ? ' · ' + esc(EDITION.price) : ''}</a>` : ''
  $('demo').hidden = EDITION.kind !== 'demo'
  $('view').innerHTML = (loadFailed ? `<div class="card alert">${esc(t('storageRead'))}</div>` : '') +
    (page === 'home' ? home() : page === 'settings' ? settings() : page === 'history' ? historyPage() : page === 'privacy' ? privacyPage() : page === 'bin' ? binPage() : page === 'search' ? searchPage() : collection(page))
}
const head = (title, lead, actions = '') => `<div class="pagehead"><div><h1 tabindex="-1">${esc(title)}</h1>${lead ? `<p>${esc(lead)}</p>` : ''}</div><div class="actions">${actions}</div></div>`

function searchPage() {
  const r = S.searchAll(db, globalQ), n = KINDS.reduce((a, k) => a + r[k].length, 0)
  return head(t('searchAll'), globalQ ? t('searchFound', { n, q: globalQ }) : t('searchAllLead')) +
    KINDS.filter((k) => r[k].length).map((k) => `<div class="card"><h2>${esc(t(k))} <span class="tag">${r[k].length}</span></h2><div class="recordlist">${r[k].map((x) => `<article class="record"><div class="body"><h3>${esc(x.name)}</h3><p>${esc(k === 'products' ? [x.sku, x.category, x.price && money(x.price, x.currency)].filter(Boolean).join(' · ') : [x.contact, x.phone, x.email].filter(Boolean).join(' · '))}</p></div><div class="actions">${btn('found', esc(t('openIt')), 'secondary', `data-kind="${k}" data-id="${esc(x.id)}"`)}</div></article>`).join('')}</div></div>`).join('') +
    (globalQ && !n ? `<div class="card empty"><h2>${esc(t('noMatches'))}</h2></div>` : '')
}
function binPage() {
  const bin = db.bin || []
  return head(t('bin'), t('binLead'), bin.length ? btn('bin-empty', esc(t('binEmpty')), 'ghost del') : '') +
    `<div class="card">${bin.length ? `<div class="recordlist">${bin.slice(0, 300).map((b) => `<article class="record"><div class="body"><h3>${esc(b.record.name)}</h3><p>${esc(t(b.kind))} · ${esc(new Date(b.at).toLocaleString(locale()))}</p></div><div class="actions">${btn('bin-restore', esc(t('putBack')), 'secondary', `data-id="${esc(b.record.id)}"`)}${btn('bin-delete', esc(t('deleteForGood')), 'ghost del', `data-id="${esc(b.record.id)}"`)}</div></article>`).join('')}</div>${bin.length > 300 ? `<p class="note">300 ${esc(t('of', { n: bin.length }))}</p>` : ''}` : `<p>${esc(t('binNone'))}</p>`}</div>`
}

function home() {
  const total = KINDS.reduce((n, k) => n + db[k].length, 0)
  return head(total ? t('homeTitle') : t('homeEmptyTitle'), total ? t('homeLead') : t('homeEmptyLead')) +
    `<div class="hero card"><div><h2>${esc(total ? t('hero') : t('heroEmpty'))}</h2><p>${esc(t('heroLead'))}</p></div><div class="actions">${btn('quick', t('addSomething'))}${btn('bring', t('bringData'), 'secondary')}${btn('pdf-excel', t('pdfToExcel'), 'secondary')}${total ? '' : btn('sample', t('trySample'), 'secondary')}</div></div>` +
    `<div class="grid">${KINDS.map((k) => `<div class="card stat"><p>${esc(t(k))}</p><strong>${db[k].length}</strong><p>${esc(db[k].length ? t('listSome') : t('listEmpty'))}</p>${btn('nav', esc(t('openList', { list: listName(k) })), 'secondary', `data-page="${k}"`)}</div>`).join('')}</div>` +
    `<div class="card tips"><h2>${esc(t('tipsTitle'))}</h2><ul>${['tip1', 'tip2', 'tip4', 'tip3'].map((x) => `<li>${esc(t(x))}</li>`).join('')}</ul></div>`
}

function collection(k) {
  const u = ui[k], rows = shownRows(k)
  const cats = k === 'products' ? S.categories(db) : []
  const sortOpts = ['', ...shownFields(k)].map((f) => `<option value="${f}" ${u.sort === f ? 'selected' : ''}>${esc(f ? fl(f) : t('sortNone'))}</option>`).join('')
  const exportMenu = `<details class="menu"><summary class="secondary">${esc(t('exportMenu'))} ▾</summary><div>${btn('export', esc(t('exportXlsx')), 'ghost', 'data-how="xlsx"')}${btn('export', esc(t('exportCsv')), 'ghost', 'data-how="csv"')}${btn('export', esc(t('copyCells')), 'ghost', 'data-how="copy"')}</div></details>`
  const n = u.sel.size, tgt = n || rows.length
  const tools = `<div class="bulk ${n ? 'on' : ''}"><label class="check"><input type="checkbox" data-selall ${rows.length && rows.every((r) => u.sel.has(r.id)) ? 'checked' : ''}> ${esc(t('selAll'))}</label>
    <span class="scope">${esc(t('toolsOn'))} <b>${esc(n ? t('selected', { n }) : t('shown', { n: rows.length }))}</b></span>
    <div class="actions">${btn('bulk-field', esc(t('changeField')), 'secondary', tgt ? '' : 'disabled')}${k === 'products' ? btn('bulk-price', esc(t('changePrices')), 'secondary', tgt ? '' : 'disabled') : ''}${btn('bulk-replace', esc(t('findReplace')), 'secondary', tgt ? '' : 'disabled')}${n ? btn('bulk-dup', esc(t('duplicate')), 'secondary') + btn('bulk-remove', esc(t('remove')), 'del') + btn('sel-clear', esc(t('clearSel')), 'ghost') : ''}</div></div>`
  return head(t(k), '', btn('add', '＋ ' + esc(t('add', { one: t(ONE[k]) }))) + btn('bring', esc(t('bringData')), 'secondary') + exportMenu) +
    `<div class="card"><div class="toolbar"><input id="search" type="search" aria-label="${esc(t('findIn', { list: listName(k) }))}" placeholder="${esc(t('findIn', { list: listName(k) }))}" value="${esc(u.q)}">` +
    (cats.length ? `<select id="cat" aria-label="${esc(fl('category'))}"><option value="">${esc(t('allCats'))}</option>${cats.map((c) => `<option ${c === u.cat ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>` : '') +
    (u.mode !== 'sheet' ? `<label class="inline">${esc(t('sortBy'))} <select id="sort">${sortOpts}</select></label>` : '') +
    `<div class="seg" role="group">${['cards', 'list', 'sheet'].map((m) => btn('mode', esc(t(m)), m === u.mode ? '' : 'secondary', `data-mode="${m}" aria-pressed="${m === u.mode}"`)).join('')}</div></div>${tools}<div id="table">${table(k, rows)}</div></div>`
}

const sheetCols = (k) => ['name', ...shownFields(k).filter((f) => f !== 'name')]
function table(k, rows = shownRows(k)) {
  const u = ui[k], q = u.q || u.cat
  if (!db[k].length && u.mode !== 'sheet' || (q && !rows.length)) {
    return `<div class="empty"><h2>${esc(q ? t('noMatches') : t('noneYet', { list: listName(k) }))}</h2><p>${esc(q ? t('tryOther') : t('startName'))}</p>${q ? '' : btn('add', esc(t('add', { one: t(ONE[k]) }))) + ' ' + btn('bring', esc(t('bringData')), 'secondary') + (k === 'products' && EDITION.kind !== 'demo' || !db.products.length ? ' ' + btn('sample', esc(t('trySample')), 'ghost') : '')}</div>`
  }
  const shown = rows.slice(0, u.limit), more = rows.length - shown.length
  const moreBtn = more > 0 ? `<div class="more">${btn('more', esc(t('moreRows', { n: Math.min(more, PAGE_ROWS) })), 'secondary')} <span class="tag">${shown.length} ${esc(t('of', { n: rows.length }))}</span></div>` : ''
  const tick = (r) => `<input type="checkbox" data-sel="${esc(r.id)}" aria-label="${esc(r.name)}" ${u.sel.has(r.id) ? 'checked' : ''}>`
  if (u.mode !== 'sheet') {
    return `<div class="${u.mode === 'cards' ? 'recordgrid' : 'recordlist'}">${shown.map((r) => `<article class="record ${u.sel.has(r.id) ? 'picked' : ''}"><label class="pick">${tick(r)}</label><div class="body"><h3>${esc(r.name)}</h3><p>${esc(k === 'products' ? [r.sku, r.category, r.unit].filter(Boolean).join(' · ') : [r.contact, r.phone, r.email].filter(Boolean).join(' · '))}</p>` +
      (k === 'products' ? `<p class="nums">${r.price !== '' ? `<strong>${esc(money(r.price, r.currency))}</strong>` : ''}${r.cost !== '' ? ` <span class="tag">${esc(fl('cost'))} ${esc(money(r.cost, r.currency))}${margin(r) ? ' · ' + esc(t('margin')) + ' ' + margin(r) : ''}</span>` : ''}${r.stock !== '' ? ` <span class="stock ${Number(r.stock) === 0 ? 'out' : ''}">${esc(Number(r.stock) === 0 ? t('outOfStock') : t('inStock', { n: r.stock }))}</span>` : ''}</p>` : '') +
      `</div><div class="actions">${btn('edit', esc(t('edit')), 'secondary', `data-id="${esc(r.id)}"`)}${btn('dup', esc(t('duplicate')), 'ghost', `data-id="${esc(r.id)}"`)}${btn('remove', esc(t('remove')), 'ghost del', `data-id="${esc(r.id)}"`)}</div></article>`).join('')}</div>${moreBtn}`
  }
  const cols = sheetCols(k)
  const sortTh = (f) => `<th class="${numField(k, f) ? 'num' : ''}" ${u.sort === f ? `aria-sort="${u.dir === 'asc' ? 'ascending' : 'descending'}"` : ''}><button type="button" class="sorter" data-action="sort" data-field="${f}">${esc(fl(f))}${u.sort === f ? (u.dir === 'asc' ? ' ▲' : ' ▼') : ''}</button></th>`
  const cell = (r, f, ri) => {
    const num = numField(k, f)
    if (f === 'currency') return `<td><select class="cell" data-r="${ri}" data-c="${f}" data-id="${esc(r.id)}" aria-label="${esc(r.name + ' ' + fl(f))}">${S.currencies.map((c) => `<option ${c === r[f] ? 'selected' : ''}>${c}</option>`).join('')}</select></td>`
    return `<td class="${num ? 'num' : ''}"><input class="cell${num ? ' num' : ''}" data-r="${ri}" data-c="${f}" data-id="${esc(r.id)}" ${num ? 'inputmode="decimal"' : ''} aria-label="${esc(r.name + ' ' + fl(f))}" value="${esc(shownValue(k, f, r[f]))}"></td>`
  }
  const ri0 = shown.length
  const newRow = `<tr class="newrow" data-new>${'<td class="tick">＋</td>'}${cols.map((f, ci) => f === 'currency'
    ? `<td><select class="cell" data-r="${ri0}" data-c="${f}" data-new aria-label="${esc(t('newRow') + ' ' + fl(f))}">${S.currencies.map((c) => `<option ${c === db.brand.currency ? 'selected' : ''}>${c}</option>`).join('')}</select></td>`
    : `<td class="${numField(k, f) ? 'num' : ''}"><input class="cell${numField(k, f) ? ' num' : ''}" data-r="${ri0}" data-c="${f}" data-new ${ci === 0 ? `placeholder="${esc(t('newRow'))}"` : ''} aria-label="${esc(t('newRow') + ' ' + fl(f))}"></td>`).join('')}${k === 'products' ? '<td></td>' : ''}<td></td></tr>`
  return `<p class="note">${esc(t('sheetNote'))}</p><div class="tablewrap"><table class="sheet"><thead><tr><th class="tick"><input type="checkbox" data-selall aria-label="${esc(t('selAll'))}" ${rows.length && rows.every((r) => u.sel.has(r.id)) ? 'checked' : ''}></th>${cols.map(sortTh).join('')}${k === 'products' ? `<th class="num">${esc(t('margin'))}</th>` : ''}<th></th></tr></thead><tbody>` +
    shown.map((r, ri) => `<tr class="${u.sel.has(r.id) ? 'picked' : ''}" data-id="${esc(r.id)}"><td class="tick">${tick(r)}</td>${cols.map((f) => cell(r, f, ri)).join('')}${k === 'products' ? `<td class="num m" data-margin="${esc(r.id)}">${margin(r)}</td>` : ''}<td class="rowact">${btn('edit', '⋯', 'ghost', `data-id="${esc(r.id)}" aria-label="${esc(t('edit') + ' ' + r.name)}"`)}</td></tr>`).join('') +
    newRow + `</tbody></table></div>${moreBtn}`
}

function historyPage() {
  return head(t('history'), t('historyLead')) + `<div class="card"><div class="actions">${btn('undo', esc(t('undoLast')), '', journal.past.length ? '' : 'disabled')}${btn('redo', esc(t('redo')), 'secondary', journal.future.length ? '' : 'disabled')}</div><p class="note">${esc(t('historyNote'))}</p>` +
    (journal.past.length ? `<div class="recordlist">${journal.past.slice().reverse().map((x) => `<article class="record"><div class="body"><strong>${esc(x.label)}</strong><p>${esc(new Date(x.at).toLocaleString(locale()))}</p></div></article>`).join('')}</div>` : `<p>${esc(t('noChanges'))}</p>`) + '</div>'
}
let storeFacts = null
async function readStoreFacts() {
  const f = { kind: store?.kind || '', persisted: null, used: null }
  try { f.persisted = await navigator.storage?.persisted?.() ?? null } catch { /* not told */ }
  try { const e = await navigator.storage?.estimate?.(); if (e) f.used = e.usage } catch { /* not told */ }
  storeFacts = f
  if (page === 'privacy') render()
}
function privacyPage() {
  if (!storeFacts) readStoreFacts()
  const f = storeFacts || {}, kb = (n) => (n == null ? '—' : n < 1e6 ? Math.round(n / 1024) + ' KB' : (n / 1e6).toFixed(1) + ' MB')
  const size = new Blob([JSON.stringify(journal)]).size
  const rows = [[t('privWhereLbl'), f.kind === 'indexeddb' ? t('privIdb') : f.kind === 'localstorage' ? t('privLs') : '—'],
    [t('privSize'), kb(size) + ' · ' + t('privSteps', { n: journal.past.length })], [t('privAllSite'), kb(f.used)],
    [t('privKept'), f.persisted === true ? t('privPersistYes') : f.persisted === false ? t('privPersistNo') : '—'],
    [t('privNetLbl'), EDITION.kind === 'demo' ? t('privDemo') : t('privNet1')], [t('privAi'), t('privAiNone')], [t('privLocked'), C.available() ? t('privLockedYes') : t('privLockedNo')]]
  return head(t('privTitle'), t('privLead')) +
    `<div class="card"><table class="mini facts">${rows.map(([a, b]) => `<tr><th>${esc(a)}</th><td>${esc(b)}</td></tr>`).join('')}</table></div>` +
    `<div class="card"><h2>${esc(t('privWhere'))}</h2><p>${esc(t('privWhere1'))}</p><p>${esc(t('privWhere2'))}</p><div class="actions">${btn('backup', esc(t('downloadBackup')), 'secondary')}${C.available() ? btn('locked-backup', esc(t('lockedBackup')), 'secondary') : ''}${f.persisted === false ? btn('persist', esc(t('askPersist')), 'secondary') : ''}</div></div>` +
    `<div class="card"><h2>${esc(t('privNet'))}</h2>${EDITION.kind === 'demo' ? `<p>${esc(t('privDemo'))}</p>` : `<p>${esc(t('privNet1'))}</p><p>${esc(t('privNet2'))}</p>`}</div>`
}
let fieldsKind = 'products'
function settings() {
  const b = db.brand, k = fieldsKind
  const own = S.customOf(db, k), hidden = db.hidden?.[k] || []
  const term = (key) => `<label>${esc(WORDS[lang]?.[key] ?? WORDS.en[key])}<input name="${key}" maxlength="40" value="${esc(db.terms?.[key] || '')}" placeholder="${esc(WORDS[lang]?.[key] ?? WORDS.en[key])}"></label>`
  return head(t('settings'), t('settingsLead')) + `<div class="card"><h2>${esc(t('looks'))}</h2><form id="brandForm"><div class="formgrid">` +
    `<label>${esc(t('bizName'))}<input required maxlength="64" name="name" value="${esc(b.name)}"></label><label>${esc(t('subtitle'))}<input maxlength="100" name="subtitle" value="${esc(b.subtitle)}"></label>` +
    `<label>${esc(t('accent'))}<input type="color" name="accent" value="${esc(b.accent)}"></label><label>${esc(t('defCur'))}<select name="currency">${S.currencies.map((x) => `<option ${x === b.currency ? 'selected' : ''}>${x}</option>`).join('')}</select></label>` +
    `<div class="span2 logo-row"><span class="mark big ${b.logo ? 'logo' : ''}">${b.logo ? `<img src="${esc(b.logo)}" alt="">` : esc([...(b.name || 'W')][0].toUpperCase())}</span>${btn('pick-logo', esc(t(b.logo ? 'logoChange' : 'logoAdd')), 'secondary')}${b.logo ? btn('logo-off', esc(t('logoRemove')), 'ghost') : ''}<input type="hidden" name="logo" value="${esc(b.logo || '')}"></div>` +
    `</div><div id="brandError" class="alert"></div><div class="foot"><button>${esc(t('saveLooks'))}</button></div></form></div>` +
    `<div class="card"><h2>${esc(t('language'))}</h2><div class="seg">${Object.entries(LANGS).map(([l, n]) => btn('lang', n, lang === l ? '' : 'secondary', `data-lang="${l}" lang="${l}"`)).join('')}</div>${lang === 'my' ? `<p class="note">${esc(t('myDraft'))}</p>` : ''}</div>` +
    `<div class="card"><h2>${esc(t('namesTitle'))}</h2><p>${esc(t('namesLead'))}</p><form id="termsForm"><div class="formgrid">${['products', 'product', 'customers', 'customer', 'suppliers', 'supplier'].map(term).join('')}</div>` +
    `<details class="optional"><summary>${esc(t('fieldNames'))}</summary><div class="formgrid">${[...new Set(Object.values(S.fields).flat())].map((f) => term('f_' + f)).join('')}</div></details><div class="foot"><button>${esc(t('saveNames'))}</button></div></form></div>` +
    `<div class="card"><h2>${esc(t('fieldsTitle'))}</h2><p>${esc(t('fieldsLead'))}</p><div class="seg" role="group">${KINDS.map((x) => btn('fields-kind', esc(t(x)), x === k ? '' : 'secondary', `data-kind="${x}" aria-pressed="${x === k}"`)).join('')}</div>` +
    `<form id="fieldsForm" data-kind="${k}"><fieldset class="choice"><legend>${esc(t('fieldsUsed'))}</legend>${S.fields[k].map((f) => `<label class="check"><input type="checkbox" name="use" value="${f}" ${hidden.includes(f) ? '' : 'checked'} ${S.required[k].includes(f) ? 'disabled' : ''}> ${esc(fl(f))}</label>`).join('')}</fieldset>` +
    `<fieldset class="choice"><legend>${esc(t('fieldsOwn'))}</legend><div id="ownFields">${own.map((c) => ownFieldRow(c)).join('')}</div>${btn('own-add', '＋ ' + esc(t('fieldAdd')), 'secondary')}</fieldset><div class="alert" id="fieldsError"></div><div class="foot"><button>${esc(t('saveFields'))}</button></div></form></div>` +
    `<div class="card"><h2>${esc(t('dataTitle'))}</h2><p>${esc(t('dataLead'))}</p><div class="actions" style="margin-top:12px">${btn('backup', esc(t('downloadBackup')), 'secondary')}${C.available() ? btn('locked-backup', esc(t('lockedBackup')), 'secondary') : ''}${btn('restore', esc(t('restoreBackup')), 'secondary')}${btn('all-excel', esc(t('allExcel')), 'secondary')}</div>` +
    `<div class="actions" style="margin-top:12px">${KINDS.map((k) => btn('empty-list', esc(t('emptyList', { list: listName(k) })), 'ghost del', `data-kind="${k}" ${db[k].length ? '' : 'disabled'}`)).join('')}</div></div>`
}

const ownFieldRow = (c = {}) => `<div class="ownfield" data-key="${esc(c.key || '')}"><input name="label" maxlength="40" required value="${esc(c.label || '')}" placeholder="${esc(t('fieldName'))}" aria-label="${esc(t('fieldName'))}"><select name="type" aria-label="${esc(t('fieldType'))}"><option value="text" ${c.type === 'number' ? '' : 'selected'}>${esc(t('typeText'))}</option><option value="number" ${c.type === 'number' ? 'selected' : ''}>${esc(t('typeNumber'))}</option></select>${btn('own-del', '✕', 'ghost', `aria-label="${esc(t('remove'))}"`)}</div>`
function pickLogo() {
  const f = document.createElement('input')
  f.type = 'file'; f.accept = 'image/png,image/jpeg,image/webp,image/gif'
  f.onchange = () => {
    const file = f.files[0]
    if (!file) return
    if (file.size > 200000) return toast(t('logoBig'), { bad: true })
    const r = new FileReader()
    r.onload = () => { const form = $('brandForm'); form.logo.value = r.result; const m = form.querySelector('.mark.big'); m.classList.add('logo'); m.innerHTML = `<img src="${esc(r.result)}" alt="">` }
    r.readAsDataURL(file)
  }
  f.click()
}

// ---- dialogs ----
function modal(title, content, wide = false) {
  if ($('dialog').open) $('dialog').close()
  $('dialog').classList.toggle('wide', wide)
  $('dialogBody').innerHTML = `<div class="dialoghead"><h2>${esc(title)}</h2>${btn('close', esc(t('close')), 'ghost')}</div>${content}`
  $('dialog').showModal()
}
function demoModal() {
  modal(t('demoTitle'), `<p>${esc(t('demoLimit', { n: EDITION.limit }))}</p><div class="foot">${btn('close', esc(t('close')), 'secondary')}<a class="button buy" href="${esc(EDITION.buy)}" target="_top">${esc(t('demoBuy'))}${EDITION.price ? ' · ' + esc(EDITION.price) : ''}</a></div>`)
}
function quickStart() {
  modal(t('addSomething'), `<div class="recordgrid">${KINDS.map((k) => `<article class="record"><h3>${esc(t(k))}</h3>${btn('quick-add', esc(t('add', { one: t(ONE[k]) })), 'secondary', `data-page="${k}"`)}</article>`).join('')}</div>`)
}
function field(k, f, v, auto = false) {
  const req = S.required[k].includes(f), name = esc(fl(f)) + (req ? ' *' : '')
  if (f === 'notes' || f === 'address') return `<label class="span2">${name}<textarea name="${f}">${esc(v)}</textarea></label>`
  if (f === 'currency') return `<label>${name}<select name="currency">${S.currencies.map((x) => `<option ${x === v ? 'selected' : ''}>${x}</option>`).join('')}</select></label>`
  const num = numField(k, f)
  const list = f === 'category' ? ' list="catlist"' : f === 'unit' ? ' list="unitlist"' : ''
  return `<label>${name}<input name="${f}" value="${esc(v)}" ${req ? 'required' : ''} ${auto ? 'autofocus' : ''} ${f === 'email' ? 'type="email"' : num ? 'inputmode="decimal"' : 'type="text"'}${list}></label>`
}
const datalists = () => `<datalist id="catlist">${S.categories(db).map((c) => `<option value="${esc(c)}">`).join('')}</datalist><datalist id="unitlist">${[...new Set(['each', ...db.products.map((p) => p.unit).filter(Boolean)])].map((c) => `<option value="${esc(c)}">`).join('')}</datalist>`
function recordModal(k, id) {
  const r = id ? db[k].find((x) => x.id === id) : null
  if (id && !r) return
  const v = r || { currency: db.brand.currency, unit: 'each', category: k === 'products' ? ui.products.cat : '' }
  const main = (k === 'products' ? ['name', 'sku', 'price', 'category'] : ['name', 'phone', 'email', 'contact']).filter((f) => shownFields(k).includes(f))
  modal(t(id ? 'edit1' : 'add1', { one: t(ONE[k]) }), `<form id="recordForm" data-kind="${k}" data-id="${esc(id || '')}"><div class="formgrid">${main.map((f, i) => field(k, f, v[f] || '', i === 0)).join('')}</div>` +
    `<details ${id ? 'open' : ''} class="optional"><summary>${esc(t('more'))}</summary><div class="formgrid">${shownFields(k).filter((f) => !main.includes(f)).map((f) => field(k, f, v[f] || '')).join('')}</div></details>${datalists()}` +
    `<div class="alert" id="formError"></div><div class="foot">${id ? btn('dup', esc(t('duplicate')), 'ghost', `data-id="${esc(id)}"`) + btn('remove', esc(t('remove')), 'ghost del', `data-id="${esc(id)}"`) : ''}<span class="grow"></span>${btn('close', esc(t('cancel')), 'secondary')}${id ? '' : `<button type="submit" class="secondary" name="again" value="1">${esc(t('saveAndNew'))}</button>`}<button type="submit">${esc(t('save'))}</button></div></form>`)
}
function fieldModal(k) {
  const ids = targets(k), fields = shownFields(k).filter((f) => f !== 'sku' || ids.length === 1)
  modal(t('changeField'), `<form id="fieldForm" data-kind="${k}"><div class="formgrid"><label>${esc(t('fieldPick'))}<select name="field" id="fieldPick">${fields.map((f) => `<option value="${f}">${esc(fl(f))}</option>`).join('')}</select></label><label id="valueWrap">${esc(t('newValue'))}<input name="value" list="catlist"></label></div>${datalists()}<p class="note">${esc(t('emptyIt'))}</p><div class="alert" id="formError"></div><div class="foot">${btn('close', esc(t('cancel')), 'secondary')}<button type="submit">${esc(t('apply', { n: ids.length }))}</button></div></form>`)
  $('fieldPick').value = k === 'products' && fields.includes('category') ? 'category' : fields.includes('notes') ? 'notes' : fields[0]
  fieldValueInput(k)
}
function fieldValueInput(k) {
  const f = $('fieldPick').value, wrap = $('valueWrap')
  wrap.innerHTML = esc(t('newValue')) + (f === 'currency' ? `<select name="value">${S.currencies.map((c) => `<option>${c}</option>`).join('')}</select>` : f === 'notes' || f === 'address' ? '<textarea name="value"></textarea>' : `<input name="value" ${f === 'category' ? 'list="catlist"' : f === 'unit' ? 'list="unitlist"' : ''} ${numField(k, f) ? 'inputmode="decimal"' : ''}>`)
}
function priceModal() {
  const ids = targets('products')
  modal(t('changePrices'), `<form id="priceForm"><div class="formgrid"><label>${esc(t('fieldPick'))}<select name="field"><option value="price">${esc(fl('price'))}</option><option value="cost">${esc(fl('cost'))}</option></select></label>` +
    `<label>${esc(t('how'))}<select name="by"><option value="pct">${esc(t('byPct'))}</option><option value="amt">${esc(t('byAmt'))}</option><option value="set">${esc(t('setTo'))}</option></select></label>` +
    `<label>${esc(t('amount'))}<input name="value" inputmode="decimal" required autofocus placeholder="10"></label>` +
    `<label>${esc(t('roundLbl'))}<select name="round"><option value="">${esc(t('roundNone'))}</option><option value="1">${esc(t('round1'))}</option><option value="0.5">${esc(t('round05'))}</option><option value="0.05">${esc(t('round005'))}</option><option value=".99">${esc(t('round99'))}</option><option value="10">${esc(t('round10'))}</option></select></label></div>` +
    `<p class="note">${esc(t('pctHint'))}</p><div id="pricePreview"></div><div class="alert" id="formError"></div><div class="foot">${btn('close', esc(t('cancel')), 'secondary')}<button type="submit">${esc(t('apply', { n: ids.length }))}</button></div></form>`)
  pricePreview()
}
function pricePreview() {
  const f = $('priceForm'), el = $('pricePreview')
  if (!f || !el) return
  const o = Object.fromEntries(new FormData(f)), ids = targets('products').slice(0, 5)
  if (o.value === '') { el.innerHTML = ''; return }
  try {
    const r = S.adjustNumbers(db, ids, o), after = new Map(r.state.products.map((p) => [p.id, p]))
    el.innerHTML = `<p class="note">${esc(t('previewFirst', { n: ids.length }))}</p><table class="mini"><tr><th>${esc(fl('name'))}</th><th class="num">${esc(t('before'))}</th><th class="num">${esc(t('after'))}</th></tr>${ids.map((id) => { const p = db.products.find((x) => x.id === id); return `<tr><td>${esc(p.name)}</td><td class="num">${esc(money(p[o.field], p.currency))}</td><td class="num"><b>${esc(money(after.get(id)[o.field], p.currency))}</b></td></tr>` }).join('')}</table>`
    $('formError').textContent = ''
  } catch (e) { el.innerHTML = ''; $('formError').textContent = e.message }
}
function replaceModal(k) {
  const ids = targets(k)
  modal(t('findReplace'), `<form id="replaceForm" data-kind="${k}"><div class="formgrid"><label>${esc(t('find'))}<input name="find" required autofocus></label><label>${esc(t('replaceWith'))}<input name="replace"></label>` +
    `<label>${esc(t('fieldPick'))}<select name="field"><option value="*">${esc(t('anyField'))}</option>${shownFields(k).map((f) => `<option value="${f}">${esc(fl(f))}</option>`).join('')}</select></label>` +
    `<div><label class="check"><input type="checkbox" name="matchCase"> ${esc(t('matchCase'))}</label><label class="check"><input type="checkbox" name="whole"> ${esc(t('wholeCell'))}</label></div></div>` +
    `<p class="note" id="replaceCount"></p><div class="alert" id="formError"></div><div class="foot">${btn('close', esc(t('cancel')), 'secondary')}<button type="submit">${esc(t('apply', { n: ids.length }))}</button></div></form>`)
}
function replaceCount() {
  const f = $('replaceForm'); if (!f) return
  const o = Object.fromEntries(new FormData(f)), k = f.dataset.kind
  if (!o.find) { $('replaceCount').textContent = ''; return }
  try {
    const r = S.replaceText(db, k, targets(k), o.field, o.find, o.replace || '', { matchCase: !!o.matchCase, whole: !!o.whole })
    $('replaceCount').textContent = t('matches', { n: r.hits, r: r.changed }); $('formError').textContent = ''
  } catch (e) { $('replaceCount').textContent = ''; $('formError').textContent = e.message }
}

// ---- bringing data in: files, pasted cells, PDFs ----
let importCtx = null, pdfReady = null, bringKind = 'products', toExcelOnly = false
function bringModal(k = KINDS.includes(page) ? page : 'products', excelOnly = false) {
  bringKind = k; toExcelOnly = excelOnly
  modal(excelOnly ? t('pdfToExcel') : t('bringTitle'), `<p>${esc(t('bringLead'))}</p><div class="drop" id="dropZone">${btn('pick-file', esc(t('chooseFiles')))} <span>${esc(t('dropHere'))}</span></div><div id="readStatus" class="note" role="status"></div>` +
    (excelOnly ? '' : `<form id="pasteForm"><label>${esc(t('pasteLbl'))}<textarea name="text" placeholder="${esc(t('pastePh'))}"></textarea></label><div class="foot">${btn('template', esc(t('template')), 'ghost')}<span class="grow"></span><button type="submit">${esc(t('review'))}</button></div></form>`), true)
}
function chooseFile(mode) {
  const f = $('file')
  f.multiple = mode !== 'restore'
  f.accept = mode === 'restore' ? '.json,application/json' : '.csv,.tsv,.txt,.xlsx,.pdf,text/csv,application/pdf,' + xlsxType
  f.dataset.mode = mode; f.value = ''; f.click()
}
function loadPdfReader() {
  if (globalThis.pdfjsLib) return Promise.resolve()
  if (pdfReady) return pdfReady
  const add = (src) => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(Error('The PDF reader did not load (' + src + ')')); document.head.append(s) })
  pdfReady = add('vendor/pdf.worker.js').then(() => add('vendor/pdf.js')).catch((e) => { pdfReady = null; throw e })
  return pdfReady
}
const status = (m) => { const el = $('readStatus'); if (el) el.textContent = m }
/** Files → one table: PDFs and sheets with the same column names join; different names make extra columns. */
async function readFiles(files) {
  if (!$('dialog').open || !$('readStatus')) bringModal(bringKind, toExcelOnly)
  const tables = [], problems = []
  for (const f of files) {
    try {
      if (f.size > 20e6) throw Error(t('fileTooBig'))
      const name = f.name.toLowerCase()
      status(t('reading', { name: f.name }))
      if (name.endsWith('.pdf') || f.type === 'application/pdf') {
        await loadPdfReader()
        let buf = await f.arrayBuffer(), words, password
        for (;;) {
          try { words = await P.words(buf.slice(0), { password, onPage: (p, n) => status(t('readingPage', { p, n }) + ' ' + f.name) }); break } catch (e) {
            if (e && e.name === 'PasswordException') { password = await askPassword(f.name); if (password == null) throw Error(t('pdfPassword', { f: f.name })); continue }
            throw e
          }
        }
        const tb = P.table(words)
        if (!tb.rows.length) throw Error(t('pdfNone', { f: f.name }))
        tables.push({ file: f.name, raw: tb.guessedHeader ? [tb.headers, ...tb.rows] : tb.rows })
      } else if (name.endsWith('.xlsx')) {
        const sheets = (await X.read(await f.arrayBuffer())).filter((s) => s.rows.length)
        if (!sheets.length) throw Error(t('noneYet', { list: f.name }))
        const s = sheets.length > 1 ? await pickSheet(f.name, sheets) : sheets[0]
        if (!s) continue
        tables.push({ file: f.name + (sheets.length > 1 ? ' · ' + s.name : ''), raw: s.rows })
      } else if (name.endsWith('.xls')) throw Error(t('xlsOld'))
      else if (/\.(csv|tsv|txt)$/.test(name) || /^text\//.test(f.type)) {
        tables.push({ file: f.name, raw: S.readGrid(S.decodeText(await f.arrayBuffer())) })
      } else throw Error(t('unknownFile'))
    } catch (e) { problems.push(e.message || String(e)) }
  }
  status('')
  if (!tables.length) { if (problems.length) showProblems(problems); return }
  tableModal(tables, problems)
}
function showProblems(problems) {
  const el = $('readStatus')
  if (el) { el.className = 'alert'; el.textContent = problems.join(' · ') } else toast(problems.join(' · '), { bad: true })
}
function askPassword(file) {
  return new Promise((done) => {
    const el = $('readStatus')
    el.className = 'note'
    el.innerHTML = `<form id="pwForm" class="inlineform"><label>${esc(t('pdfPassword', { f: file }))} <input type="password" name="pw" autocomplete="off" autofocus></label> <button>${esc(t('open'))}</button> ${btn('pw-cancel', esc(t('cancel')), 'ghost')}</form>`
    $('pwForm').onsubmit = (e) => { e.preventDefault(); const v = new FormData(e.target).get('pw'); el.innerHTML = ''; done(String(v || '')) }
    el.querySelector('[data-action=pw-cancel]').onclick = (e) => { e.stopPropagation(); el.innerHTML = ''; done(null) }
  })
}
function pickSheet(file, sheets) {
  return new Promise((done) => {
    const el = $('readStatus')
    el.className = 'note'
    el.innerHTML = `<div class="inlineform"><b>${esc(file)}</b> · ${esc(t('sheetPick'))}: ${sheets.map((s, i) => `<button type="button" class="secondary" data-sheet="${i}">${esc(s.name)} (${s.rows.length})</button>`).join(' ')}</div>`
    el.querySelectorAll('[data-sheet]').forEach((b) => (b.onclick = (e) => { e.stopPropagation(); el.innerHTML = ''; done(sheets[Number(b.dataset.sheet)]) }))
  })
}
/** Several tables → one: columns joined by name. */
function joinTables(tables, firstRowHeads) {
  const heads = [], rows = [], notes = { title: [], repeats: 0, totals: 0, sections: 0, currency: '' }
  // "Code" and "Item code", "Price" and "Price (฿)": the same column when both name the same field
  const kind = KINDS.includes(bringKind) ? bringKind : 'products'
  const key = (h) => { const g = S.guessMapping(kind, [h], db); const f = S.fieldsOf(db, kind).find((x) => g[x] === h); return f ? 'f:' + f : 'h:' + h.trim().toLowerCase() }
  for (const tb of tables) {
    const shaped = S.shapeTable(tb.raw, { heads: firstRowHeads ? 'auto' : false })
    const headers = shaped.headers, body = shaped.rows, mine = new Set()
    notes.title.push(...shaped.notes.title); notes.currency = notes.currency || shaped.notes.currency
    for (const n of ['repeats', 'totals', 'sections']) notes[n] += shaped.notes[n]
    const idx = headers.map((h) => {
      let k = key(h)
      if (mine.has(k)) k = 'h:' + h.trim().toLowerCase()   // a second price column in one file stays its own column
      mine.add(k)
      let i = heads.findIndex((x) => x.k === k)
      if (i < 0) { heads.push({ k, h }); i = heads.length - 1 }
      return i
    })
    for (const r of body) { const row = []; r.forEach((v, j) => { row[idx[j]] = String(v ?? '').trim() }); rows.push(row) }
  }
  return { headers: heads.map((x) => x.h), rows: rows.map((r) => Array.from({ length: heads.length }, (_, i) => r[i] ?? '')).filter((r) => r.some(Boolean)), notes }
}
let tableCtx = null
function tableModal(tables, problems = []) {
  tableCtx = { tables, heads: true }
  drawTableModal(problems)
}
function drawTableModal(problems = []) {
  const j = joinTables(tableCtx.tables, tableCtx.heads), files = tableCtx.tables.map((x) => x.file).join(', ')
  tableCtx.joined = j
  const left = [j.notes.title.length && t('leftTitle', { n: j.notes.title.length }), j.notes.repeats && t('leftRepeats', { n: j.notes.repeats }), j.notes.totals && t('leftTotals', { n: j.notes.totals })].filter(Boolean)
  modal(toExcelOnly ? t('pdfToExcel') : t('bringTitle'), `<p><b>${esc(t('pdfFound', { r: j.rows.length, c: j.headers.length, f: files }))}</b></p>${problems.length ? `<p class="alert">${esc(problems.join(' · '))}</p>` : ''}` +
    (left.length ? `<p class="note">${esc(t('leftOut'))}: ${esc(left.join(', '))}${j.notes.title.length ? ` <span class="tag">${esc(j.notes.title.join(' · ').slice(0, 120))}</span>` : ''}</p>` : '') +
    (j.notes.sections ? `<p class="note">${esc(t('sectionsMade', { n: j.notes.sections }))}</p>` : '') +
    `<label class="check"><input type="checkbox" id="headsBox" ${tableCtx.heads ? 'checked' : ''}> ${esc(t('firstRowHeads'))}</label>` +
    `<div class="tablewrap preview"><table class="mini"><thead><tr>${j.headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${j.rows.slice(0, 12).map((r) => `<tr>${r.map((v) => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` +
    (j.rows.length > 12 ? `<p class="note">${12} ${esc(t('of', { n: j.rows.length }))}</p>` : '') +
    `<div class="foot">${btn('table-xlsx', esc(t('saveExcel')), toExcelOnly ? '' : 'secondary')}${btn('table-csv', esc(t('saveCsv')), 'secondary')}<span class="grow"></span>${toExcelOnly ? '' : `<label class="inline">${esc(t('intoList'))} <select id="intoKind">${KINDS.map((k) => `<option value="${k}" ${k === bringKind ? 'selected' : ''}>${esc(t(k))}</option>`).join('')}</select></label>${btn('table-use', esc(t('useRows')))}`}</div>`, true)
}
const mappingSample = (parsed, h) => { const i = parsed.headers.indexOf(h); const r = parsed.rows.find((x) => x[i]); return r ? r[i] : '' }
function importModal(parsed, k) {
  if (page !== k) { page = k; render() }
  const saved = S.savedImport(db, k, parsed.headers)
  const plan = S.planImport(db, k, parsed)
  importCtx = { source: parsed, plan, k, offered: plan.added, baseline: JSON.stringify(db[k]), preview: null, mode: 'skip' }
  const guess = plan.mapping, heads = plan.table.headers
  const hasSkus = k === 'products' && db.products.some((p) => p.sku)
  const opt = (h, f) => `<option value="${esc(h)}" ${guess[f] === h ? 'selected' : ''}>${esc(h)}${mappingSample(plan.table, h) ? ' — ' + esc(t('sample', { v: mappingSample(plan.table, h).slice(0, 30) })) : ''}</option>`
  const cur = db.brand.currency
  const select = (f) => f === 'currency'
    ? `<select name="currency"><optgroup label="${esc(t('everyRowGroup'))}">${[cur, ...S.currencies.filter((c) => c !== cur)].map((c) => `<option value="=${c}" ${(guess.currency || '=' + cur) === '=' + c ? 'selected' : ''}>${esc(t('everyRow', { c }))}</option>`).join('')}</optgroup><optgroup label="${esc(t('fromColumn'))}">${heads.map((h) => opt(h, f)).join('')}</optgroup></select>`
    : `<select name="${f}"><option value="">${esc(t('leaveOut'))}</option>${heads.map((h) => opt(h, f)).join('')}</select>`
  modal(t('bringTitle') + ' → ' + t(k), `<p>${esc(t('mapLead'))}</p>${saved ? `<p class="note ok">${esc(t('mapSaved'))}</p>` : ''}<form id="mapForm"><div class="formgrid">${shownFields(k).map((f) => `<label>${esc(fl(f))}${S.required[k].includes(f) ? ' *' : ''}${select(f)}</label>`).join('')}</div>` +
    (plan.added.length ? `<fieldset class="choice" id="ownBox"><legend>${esc(t('newOwnFields'))}</legend><p class="note">${esc(t('newOwnHint'))}</p>${plan.added.map((h) => `<label class="check"><input type="checkbox" name="__keep" value="${esc(h)}" checked> ${esc(h)}${mappingSample(plan.table, h) ? ' — ' + esc(t('sample', { v: mappingSample(plan.table, h).slice(0, 30) })) : ''}</label>`).join('')}</fieldset>` : '') +
    (hasSkus ? `<fieldset class="choice"><legend>${esc(t('whenSku'))}</legend><label class="check"><input type="radio" name="__mode" value="skip" checked> ${esc(t('skipIt'))}</label><label class="check"><input type="radio" name="__mode" value="update"> ${esc(t('updateIt'))}</label></fieldset>` : '') +
    `</form><div id="importPreview"></div>`, true)
  preview()
}
/** The form's choices → the columns for each field, and the columns kept as the owner's own fields. */
function mapChoices() {
  const fd = new FormData($('mapForm')), o = {}
  for (const [k, v] of fd) if (!k.startsWith('__')) o[k] = v
  return { mapping: o, keep: fd.getAll('__keep').map(String), mode: fd.get('__mode') || 'skip' }
}
function preview() {
  const x = importCtx, form = $('mapForm')
  if (!x || !form) return
  const c0 = mapChoices()
  x.mode = c0.mode
  try {
    x.plan = S.planImport(db, x.k, x.source, { mapping: c0.mapping, keep: c0.keep })
    x.preview = S.previewImport(x.plan.state, x.k, x.plan.table, x.plan.mapping, x.mode)
    const c = { new: 0, update: 0, skip: 0, error: 0, same: 0 }
    x.preview.forEach((r) => c[r.status]++)
    const n = c.new + c.update
    const show = [...x.preview.filter((r) => r.status === 'error'), ...x.preview.filter((r) => r.status !== 'error')].slice(0, 100)
    const desc = (r) => r.status === 'update' ? esc(r.record.name) + ' · ' + r.diff.map((f) => esc(fl(f)) + ' → ' + esc(r.record[f])).join(', ') : esc(r.record?.name || '') + (r.record?.sku ? ' · ' + esc(r.record.sku) : '') + (r.record?.price ? ' · ' + esc(money(r.record.price, r.record.currency)) : '') + (r.message ? ` <span class="warn">${esc(r.message)}</span>` : '')
    $('importPreview').innerHTML = `<div class="counts">${['new', 'update', 'same', 'skip', 'error'].filter((s) => c[s]).map((s) => `<span class="pill ${s}">${esc(t('count' + { new: 'New', update: 'Upd', same: 'Same', skip: 'Skip', error: 'Err' }[s], { n: c[s] }))}</span>`).join('')}</div>` +
      `<div class="tablewrap preview"><table class="mini"><thead><tr><th>${esc(t('line'))}</th><th>${esc(t('status'))}</th><th>${esc(fl('name'))}</th></tr></thead><tbody>${show.map((r) => `<tr><td>${r.line}</td><td class="st ${r.status}">${esc(t('st_' + r.status))}</td><td>${desc(r)}</td></tr>`).join('')}</tbody></table></div>` +
      (c.error ? `<label class="check"><input type="checkbox" id="skipErrors"> ${esc(t('leaveErrors'))}</label>` : '') +
      `<div class="foot">${btn('close', esc(t('cancel')), 'secondary')}${btn('apply-import', esc(t('bringN', { n })), '', !n || c.error ? 'disabled' : '')}</div>`
  } catch (e) { $('importPreview').innerHTML = `<p class="alert">${esc(e.message)}</p>` }
}

// ---- events ----
$('file').addEventListener('change', async () => {
  const files = [...$('file').files]
  if (!files.length) return
  try {
    if ($('file').dataset.mode === 'restore') {
      const f = files[0]
      if (f.size > 60e6) throw Error(t('fileTooBig'))
      let obj = JSON.parse(await f.text())
      if (C.isLocked(obj)) { const text = await unlockModal(obj); if (text == null) return; obj = JSON.parse(text) }
      const next = J.read(obj, S.validateBackup)
      if (!confirm(t('restoreAsk'))) return
      demoCheck(next.state)
      const was = loadFailed
      loadFailed = false
      try { writeJournal(next) } catch (e) { loadFailed = was; throw e }
      render(); toast(t('restored'))
      if ($('dialog').open) $('dialog').close()
    } else await readFiles(files)
  } catch (e) { fail(e) }
})
$('backup').onclick = backup
$('undo').onclick = () => { try { reverse('undo') } catch (e) { fail(e) } }
$('redo').onclick = () => { try { reverse('redo') } catch (e) { fail(e) } }

function act(a, b) {
  const id = b.dataset.id, k = KINDS.includes(page) ? page : null
  if (a === 'nav') navigate(b.dataset.page)
  else if (a === 'undo' || a === 'redo') { reverse(a); $('toast').style.display = 'none' }
  else if (a === 'quick') quickStart()
  else if (a === 'bring') bringModal()
  else if (a === 'pdf-excel') bringModal(k || 'products', true)
  else if (a === 'quick-add') { navigate(b.dataset.page); recordModal(b.dataset.page) }
  else if (a === 'sample') { persist(S.sample(db), 'Sample records'); if (!k) navigate('products'); else render(); toast(t('added'), { undo: true }) }
  else if (a === 'mode') { ui[k].mode = b.dataset.mode; prefs['mode_' + k] = b.dataset.mode; savePrefs(); render() }
  else if (a === 'sort') { const u = ui[k]; if (u.sort === b.dataset.field) u.dir = u.dir === 'asc' ? 'desc' : 'asc'; else { u.sort = b.dataset.field; u.dir = 'asc' } $('table').innerHTML = table(k) }
  else if (a === 'more') { ui[k].limit += PAGE_ROWS; $('table').innerHTML = table(k) }
  else if (a === 'pick-file') chooseFile('data')
  else if (a === 'template') download(bringKind + '-template.csv', '﻿' + S.csv([shownFields(bringKind).map(fl)]), 'text/csv;charset=utf-8')
  else if (a === 'found') { const x = b.dataset.kind; navigate(x); recordModal(x, id) }
  else if (a === 'bin-restore' || a === 'bin-delete' || a === 'bin-empty') {
    if (a === 'bin-delete' || a === 'bin-empty') {
      const n = a === 'bin-empty' ? (db.bin || []).length : 1
      if (!confirm(t('deleteAsk', { n }))) return
      persist(S.emptyBin(db, a === 'bin-empty' ? null : [id]), 'Deleted ' + n + ' from the bin'); render(); toast(t('deletedN', { n }), { undo: true })
    } else {
      const r = S.restoreFromBin(db, [id])
      if (r.restored) persist(r.state, 'Put back a record')
      render(); toast(r.skipped.length ? r.skipped.join(' · ') : t('putBackN', { n: r.restored }), { undo: !!r.restored, bad: !!r.skipped.length })
    }
  }
  else if (a === 'locked-backup') lockedBackupModal()
  else if (a === 'persist') navigator.storage?.persist?.().then(() => readStoreFacts())
  else if (a === 'pick-logo') pickLogo()
  else if (a === 'logo-off') { const f = $('brandForm'); f.logo.value = ''; const m = f.querySelector('.mark.big'); m.classList.remove('logo'); m.textContent = [...(db.brand.name || 'W')][0].toUpperCase() }
  else if (a === 'fields-kind') { fieldsKind = b.dataset.kind; render() }
  else if (a === 'own-add') { $('ownFields').insertAdjacentHTML('beforeend', ownFieldRow()); $('ownFields').lastElementChild.querySelector('input').focus() }
  else if (a === 'own-del') b.closest('.ownfield').remove()
  else if (a === 'backup') backup()
  else if (a === 'close') { $('dialog').close(); importCtx = null; tableCtx = null }
  else if (a === 'add') recordModal(k)
  else if (a === 'edit') recordModal(k, id)
  else if (a === 'dup') { persist(S.duplicate(db, k, [id]), 'Duplicated ' + ONE[k]); if ($('dialog').open) $('dialog').close(); render(); toast(t('dupN', { n: 1 }), { undo: true }) }
  else if (a === 'remove') { persist(S.removeMany(db, k, [id]), 'Removed ' + ONE[k]); ui[k].sel.delete(id); if ($('dialog').open) $('dialog').close(); render(); toast(t('removedBin', { n: 1 }), { undo: true }) }
  else if (a === 'bulk-field') fieldModal(k)
  else if (a === 'bulk-price') priceModal()
  else if (a === 'bulk-replace') replaceModal(k)
  else if (a === 'bulk-dup') { const ids = targets(k); persist(S.duplicate(db, k, ids), 'Duplicated ' + ids.length + ' ' + k); ui[k].sel.clear(); render(); toast(t('dupN', { n: ids.length }), { undo: true }) }
  else if (a === 'bulk-remove') { const ids = targets(k); if (ids.length > 1 && !confirm(t('removeAsk', { n: ids.length }))) return; persist(S.removeMany(db, k, ids), 'Removed ' + ids.length + ' ' + k); ui[k].sel.clear(); render(); toast(t('removedBin', { n: ids.length }), { undo: true }) }
  else if (a === 'sel-clear') { ui[k].sel.clear(); render() }
  else if (a === 'export') { b.closest('details')?.removeAttribute('open'); exportRows(k, b.dataset.how) }
  else if (a === 'all-excel') { download(`${fileBase()}-${stamp()}.xlsx`, X.write(KINDS.map((x) => sheetOf(x, db[x]))), xlsxType); toast(t('allExcelDone')) }
  else if (a === 'restore') chooseFile('restore')
  else if (a === 'empty-list') { const x = b.dataset.kind; if (!confirm(t('emptyAsk', { n: db[x].length, list: listName(x) }))) return; persist(S.removeMany(db, x, db[x].map((r) => r.id)), 'Emptied ' + x); ui[x].sel.clear(); render(); toast(t('emptied', { list: t(x) }), { undo: true }) }
  else if (a === 'lang') { lang = b.dataset.lang; prefs.lang = lang; savePrefs(); render() }
  else if (a === 'table-xlsx' || a === 'table-csv') {
    const j = tableCtx.joined, base = (tableCtx.tables[0].file.replace(/\.[^.]+$/, '') || 'table') + (tableCtx.tables.length > 1 ? '-and-more' : '')
    if (a === 'table-xlsx') download(base + '.xlsx', X.write([{ name: base.slice(0, 31), rows: [j.headers, ...j.rows], numeric: new Set(j.headers.map((_, i) => i).filter((i) => j.rows.length && j.rows.every((r) => !r[i] || /^-?\d+(\.\d+)?$/.test(r[i])))) }]), xlsxType)
    else download(base + '.csv', '﻿' + S.csv([j.headers, ...j.rows]), 'text/csv;charset=utf-8')
  } else if (a === 'table-use') { const into = $('intoKind').value; const j = tableCtx.joined; tableCtx = null; importModal({ headers: j.headers, rows: j.rows, notes: j.notes }, into) }
  else if (a === 'apply-import') {
    const x = importCtx
    if (!x?.preview || x.baseline !== JSON.stringify(db[x.k])) throw Error(t('changedWhileOpen'))
    const c = { new: 0, update: 0 }
    const skipErrors = !!$('skipErrors')?.checked
    x.preview.forEach((r) => { if (r.status in c) c[r.status]++ })
    let next = S.rememberImport(S.appendImport(x.plan.state, x.k, x.preview, { skipErrors }), x.k, x.source.headers, x.plan.mapping)
    const curs = new Set(x.preview.filter((r) => r.status === 'new').map((r) => r.record.currency))
    const first = x.k === 'products' && !db.products.length && curs.size === 1 && !curs.has(db.brand.currency) ? [...curs][0] : ''
    if (first) next = { ...next, brand: { ...next.brand, currency: first } }
    persist(next, 'Brought in ' + x.k)
    $('dialog').close(); importCtx = null; render()
    toast(t('imported', { a: c.new, u: c.update }) + (first ? ' · ' + t('currencyNow', { c: first }) : ''), { undo: true })
  }
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-action]')
  if (!b || b.disabled) return
  try { act(b.dataset.action, b) } catch (err) { fail(err) }
})
document.addEventListener('submit', (e) => {
  e.preventDefault()
  const f = e.target, err = f.id === 'brandForm' ? $('brandError') : $('formError')
  if (f.id === 'unlockForm') return
  try {
    if (f.id === 'recordForm') {
      const k = f.dataset.kind, again = e.submitter && e.submitter.name === 'again'
      persist(S.saveRecord(db, k, Object.fromEntries(new FormData(f)), f.dataset.id || undefined), (f.dataset.id ? 'Edited ' : 'Added ') + ONE[k])
      render(); toast(t('recordSaved'), { undo: true })
      if (again) recordModal(k); else $('dialog').close()
    } else if (f.id === 'brandForm') { persist({ ...db, brand: S.brand(Object.fromEntries(new FormData(f))) }, 'Changed how it looks'); render(); toast(t('looksSaved'), { undo: true }) }
    else if (f.id === 'termsForm') { persist(S.setTerms(db, Object.fromEntries(new FormData(f))), 'Changed names'); render(); toast(t('namesSaved'), { undo: true }) }
    else if (f.id === 'fieldsForm') {
      const k = f.dataset.kind, use = new Set(new FormData(f).getAll('use'))
      const own = [...f.querySelectorAll('.ownfield')].map((row) => ({ key: row.dataset.key || undefined, label: row.querySelector('[name=label]').value, type: row.querySelector('[name=type]').value }))
      const gone = S.customOf(db, k).filter((c) => !own.some((o) => o.key === c.key))
      const filled = gone.filter((c) => db[k].some((r) => r[c.key]))
      if (filled.length && !confirm(t('fieldGoneAsk', { f: filled.map((c) => c.label).join(', ') }))) return
      let next = S.setCustom(db, k, own)
      next = S.setHidden(next, k, S.fields[k].filter((x) => !use.has(x) && !S.required[k].includes(x)))
      persist(next, 'Changed the fields of ' + k); render(); toast(t('fieldsSaved'), { undo: true })
    } else if (f.id === 'lockForm') {
      const o = Object.fromEntries(new FormData(f))
      if (o.pw !== o.pw2) throw Error(t('passwordsDiffer'))
      const btnEl = f.querySelector('button[type=submit]'); btnEl.disabled = true
      C.lock(JSON.stringify(journal), o.pw).then((text) => { download(`${fileBase()}-backup-${stamp()}.locked.json`, text, 'application/json'); $('dialog').close(); toast(t('lockedDone')) }, (x) => { btnEl.disabled = false; $('formError').textContent = x.message })
    }
    else if (f.id === 'fieldForm') {
      const k = f.dataset.kind, o = Object.fromEntries(new FormData(f)), r = S.setField(db, k, targets(k), o.field, o.value ?? '')
      if (r.changed) persist(r.state, 'Changed ' + o.field + ' on ' + r.changed + ' ' + k)
      $('dialog').close(); render(); toast(r.changed ? t('changedN', { n: r.changed }) : t('nothingChanged'), { undo: !!r.changed })
    } else if (f.id === 'priceForm') {
      const o = Object.fromEntries(new FormData(f)), r = S.adjustNumbers(db, targets('products'), o)
      if (r.changed) persist(r.state, 'Changed ' + o.field + ' on ' + r.changed + ' products')
      $('dialog').close(); render(); toast(r.changed ? t('changedN', { n: r.changed }) : t('nothingChanged'), { undo: !!r.changed })
    } else if (f.id === 'replaceForm') {
      const k = f.dataset.kind, o = Object.fromEntries(new FormData(f))
      const r = S.replaceText(db, k, targets(k), o.field, o.find, o.replace || '', { matchCase: !!o.matchCase, whole: !!o.whole })
      if (r.changed) persist(r.state, 'Replaced “' + o.find + '” in ' + r.changed + ' ' + k)
      $('dialog').close(); render(); toast(r.changed ? t('changedN', { n: r.changed }) : t('nothingChanged'), { undo: !!r.changed })
    } else if (f.id === 'mapForm') preview()
    else if (f.id === 'pasteForm') {
      const text = String(new FormData(f).get('text') || '')
      if (!text.trim()) return
      tableModal([{ file: '—', raw: S.readGrid(text, text.includes('\t') ? '\t' : undefined) }])
    }
  } catch (x) { if (x && x.demo) return fail(x); const e2 = $('formError') || $('fieldsError') || err; if (e2) e2.textContent = x.message; else fail(x) }
})
document.addEventListener('input', (e) => {
  const el = e.target
  if (el.id === 'search') { const k = page; ui[k].q = el.value; ui[k].limit = PAGE_ROWS; $('table').innerHTML = table(k); refreshBulk(k) }
  else if (el.id === 'globalSearch') { globalQ = el.value; if (page !== 'search') { page = 'search'; render(); $('globalSearch').focus() } else $('view').innerHTML = searchPage() }
  else if (el.closest('#priceForm')) pricePreview()
  else if (el.closest('#replaceForm')) replaceCount()
})
document.addEventListener('change', (e) => {
  const el = e.target
  try {
    if (el.id === 'cat') { ui[page].cat = el.value; ui[page].limit = PAGE_ROWS; render(); return }
    if (el.id === 'sort') { ui[page].sort = el.value; ui[page].dir = 'asc'; $('table').innerHTML = table(page); return }
    if (el.id === 'fieldPick') return fieldValueInput($('fieldForm').dataset.kind)
    if (el.id === 'headsBox') { tableCtx.heads = el.checked; return drawTableModal() }
    if (el.closest('#mapForm')) return preview()
    if (el.id === 'skipErrors') { const b = document.querySelector('[data-action=apply-import]'); const n = importCtx.preview.filter((r) => r.status === 'new' || r.status === 'update').length; if (b) b.disabled = !n || !el.checked; return }
    if (el.dataset.sel !== undefined) { const s = ui[page].sel; el.checked ? s.add(el.dataset.sel) : s.delete(el.dataset.sel); el.closest('tr,article')?.classList.toggle('picked', el.checked); refreshBulk(page); return }
    if (el.dataset.selall !== undefined) { const s = ui[page].sel; for (const r of shownRows(page)) el.checked ? s.add(r.id) : s.delete(r.id); render(); return }
    if (el.classList.contains('cell') && el.dataset.id) saveCell(el)
  } catch (x) { fail(x) }
})
function refreshBulk(k) {
  const wrap = document.querySelector('.bulk')
  if (!wrap) return
  const tmp = document.createElement('div')
  tmp.innerHTML = collection(k)
  wrap.replaceWith(tmp.querySelector('.bulk'))
}
function saveCell(el) {
  const k = page, r = db[k].find((x) => x.id === el.dataset.id)
  if (!r) return
  const f = el.dataset.c
  if (sameValue(k, f, r[f], el.value)) { el.value = shownValue(k, f, r[f]); return }
  try {
    persist(S.saveRecord(db, k, { ...r, [f]: el.value }, r.id), 'Edited ' + ONE[k] + ' ' + f)
    const now = db[k].find((x) => x.id === r.id)
    el.value = shownValue(k, f, now[f])
    const m = document.querySelector(`[data-margin="${CSS.escape(r.id)}"]`)
    if (m) m.textContent = margin(now)
    el.classList.remove('bad')
  } catch (x) { el.value = shownValue(k, f, r[f]); el.classList.add('bad'); setTimeout(() => el.classList.remove('bad'), 2500); fail(x) }
}
function addNewRow(row) {
  const raw = {}
  row.querySelectorAll('.cell').forEach((c) => (raw[c.dataset.c] = c.value))
  if (!String(raw.name || '').trim()) return false
  persist(S.saveRecord(db, page, raw), 'Added ' + ONE[page])
  $('table').innerHTML = table(page)
  return true
}
// the new row becomes a record when you leave it or press Enter
document.addEventListener('focusout', (e) => {
  const row = e.target.closest?.('tr.newrow')
  if (!row || row.contains(e.relatedTarget)) return
  try { if (addNewRow(row)) toast(t('added'), { undo: true }) } catch (x) { fail(x) }
})
function focusCell(r, c) {
  const el = document.querySelector(`.sheet .cell[data-r="${r}"][data-c="${c}"]`)
  if (el) { el.focus(); if (el.select) el.select(); return true }
  return false
}
document.addEventListener('keydown', (e) => {
  const el = e.target, typing = /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable
  const mod = e.metaKey || e.ctrlKey
  if (mod && !e.altKey && (e.key === 'z' || e.key === 'Z' || e.key === 'y') && !(typing && !el.classList.contains('cell')) && !$('dialog').open) {
    if (el.classList?.contains('cell') && !sameValue(page, el.dataset.c, (db[page]?.find((x) => x.id === el.dataset.id) || {})[el.dataset.c] ?? '', el.value)) return   // the browser undoes typing in the cell
    e.preventDefault()
    try { reverse(e.key === 'y' || e.shiftKey ? 'redo' : 'undo') } catch (x) { fail(x) }
    return
  }
  if (e.key === '/' && !typing && KINDS.includes(page)) { e.preventDefault(); $('search')?.focus(); return }
  if (!el.classList?.contains('cell')) return
  const r = Number(el.dataset.r), c = el.dataset.c, cols = sheetCols(page), ci = cols.indexOf(c)
  const isNew = el.hasAttribute('data-new'), isSel = el.tagName === 'SELECT'
  if (e.key === 'Escape') { if (!isNew) { const rec = db[page].find((x) => x.id === el.dataset.id); if (rec) el.value = shownValue(page, c, rec[c]) } else el.value = ''; el.blur(); return }
  if (e.key === 'Enter') {
    e.preventDefault()
    if (isNew) { try { if (addNewRow(el.closest('tr'))) { toast(t('added'), { undo: true }); focusCell(r + 1, cols[0]) } } catch (x) { fail(x) } return }
    el.blur()
    focusCell(e.shiftKey ? r - 1 : r + 1, c) || focusCell(r, c)
    return
  }
  if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !isSel && !e.altKey) {
    e.preventDefault(); el.blur()
    focusCell(e.key === 'ArrowDown' ? r + 1 : r - 1, c) || focusCell(r, c)
    return
  }
  if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !isSel && !e.shiftKey) {
    const atStart = el.selectionStart === 0 && el.selectionEnd === 0, atEnd = el.selectionStart === el.value.length
    const all = el.selectionStart === 0 && el.selectionEnd === el.value.length && el.value.length > 0
    if ((e.key === 'ArrowLeft' && (atStart || all)) || (e.key === 'ArrowRight' && (atEnd || all))) {
      const to = cols[ci + (e.key === 'ArrowLeft' ? -1 : 1)]
      if (to) { e.preventDefault(); el.blur(); focusCell(r, to) || focusCell(r, c) }
    }
  }
})
// paste a block of cells into the sheet, or anything else onto the page to bring it in
document.addEventListener('paste', (e) => {
  const text = e.clipboardData?.getData('text/plain') || ''
  const el = e.target
  if (el.classList?.contains('cell') && /[\t\n]/.test(text.replace(/\r?\n$/, ''))) {
    e.preventDefault()
    const k = page, order = shownRows(k).slice(0, ui[k].limit).map((r) => r.id), r0 = Number(el.dataset.r)
    try {
      const res = S.pasteBlock(db, k, order, r0, el.dataset.c, S.parseCells(text), { cols: sheetCols(k) })
      persist(res.state, 'Pasted cells into ' + k)
      if (res.added) ui[k].limit = Math.max(ui[k].limit, order.length + res.added)
      $('table').innerHTML = table(k)
      toast(t('pasted', { u: res.updated, a: res.added }), { undo: true })
    } catch (x) { fail(x) }
    return
  }
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || $('dialog').open || !KINDS.includes(page)) return
  const files = [...(e.clipboardData?.files || [])]
  if (files.length) { e.preventDefault(); bringKind = page; readFiles(files).catch(fail); return }
  if (text.includes('\n')) {
    e.preventDefault()
    try { const p = S.parseCSV(text); bringKind = page; toExcelOnly = false; tableModal([{ file: '—', headers: p.headers, rows: p.rows, hasHead: true }]) } catch (x) { fail(x) }
  }
})
// drop files anywhere
let dragDepth = 0
const isFileDrag = (e) => [...(e.dataTransfer?.types || [])].includes('Files')
document.addEventListener('dragenter', (e) => { if (!isFileDrag(e)) return; e.preventDefault(); dragDepth++; document.body.classList.add('dragging') })
document.addEventListener('dragover', (e) => { if (isFileDrag(e)) e.preventDefault() })
document.addEventListener('dragleave', (e) => { if (!isFileDrag(e)) return; dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) document.body.classList.remove('dragging') })
document.addEventListener('drop', (e) => {
  if (!isFileDrag(e)) return
  e.preventDefault(); dragDepth = 0; document.body.classList.remove('dragging')
  const files = [...e.dataTransfer.files]
  if (!files.length) return
  if (!$('dialog').open) { bringKind = KINDS.includes(page) ? page : 'products'; toExcelOnly = false }
  readFiles(files).catch(fail)
})
// another tab saved: read the workspace again
async function otherTab() {
  try {
    const r = await store.load()
    if (r.rev === rev) return
    await reload()
    if ($('dialog').open) $('dialog').close()
    importCtx = null
    toast(t('updatedElsewhere'))
  } catch { loadFailed = true; render() }
}
if (channel) channel.onmessage = (e) => { if (e.data && e.data.rev !== rev) otherTab() }
window.addEventListener('storage', (e) => { if (e.key === KEY && store?.kind === 'localstorage') otherTab() })

// ---- start ----
;(async () => {
  try {
    store = await StudioStore.open()
    const r = await store.load()
    rev = r.rev
    if (r.journal) {
      loadedRaw = JSON.stringify(r.journal)
      try { journal = J.read(r.journal, S.validateBackup); db = journal.state } catch { loadFailed = true }
    }
    if (store.moved) toast(t('movedIdb'))
    if (db.products.length + db.customers.length + db.suppliers.length) navigator.storage?.persist?.().catch(() => {})
  } catch { storageOK = false; loadFailed = true }
  document.body.classList.remove('opening')
  render()
})()
