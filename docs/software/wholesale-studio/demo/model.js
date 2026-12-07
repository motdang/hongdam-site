/* Wholesale Studio: records, checks, imports and changes to many records at once. Pure functions: each takes a
   workspace and gives back a new one, so every change can be undone as one step (journal.js). */
(function (root, factory) {
  const api = factory()
  if (typeof module === 'object' && module.exports) module.exports = api
  else root.Studio = api
})(globalThis, () => {
  'use strict'

  const fields = {
    products: ['sku', 'name', 'category', 'unit', 'price', 'cost', 'stock', 'currency', 'notes'],
    customers: ['name', 'contact', 'email', 'phone', 'address', 'notes'],
    suppliers: ['name', 'contact', 'email', 'phone', 'address', 'notes'],
  }
  const required = { products: ['name'], customers: ['name'], suppliers: ['name'] }
  const numeric = { price: 4, cost: 4, stock: 3 }   // field: decimal places allowed
  const currencies = ['USD', 'THB', 'EUR', 'GBP', 'AUD', 'SGD', 'JPY', 'CAD', 'MYR', 'CNY', 'INR', 'NZD', 'KHR', 'LAK', 'MMK', 'VND']
  // Words and signs for a currency, in a cell ("฿", "baht") or a column name ("THB / บาท", "Price (฿)")
  const CUR_SIGNS = [['THB', /฿|บาท|\bbaht\b/i], ['EUR', /€|\beuros?\b/i], ['GBP', /£/], ['VND', /₫|\bdong\b/i], ['LAK', /₭|\bkip\b/i], ['KHR', /៛|\briels?\b/i],
    ['INR', /₹|\brupees?\b/i], ['MMK', /\bkyats?\b|ကျပ်/i], ['USD', /\bus\$|\bdollars?\b/i], ['SGD', /\bs\$/i], ['AUD', /\ba\$/i], ['MYR', /\bringgit\b/i], ['JPY', /\byen\b/i]]
  function currencyIn(text) {
    const s = String(text || '')
    const code = currencies.find((c) => new RegExp('(^|[^A-Za-z])' + c + '([^A-Za-z]|$)', 'i').test(s))
    return code || (CUR_SIGNS.find(([, re]) => re.test(s)) || [])[0] || ''
  }
  const LIMIT = 25000, BIN_MAX = 5000, IMPORTS_MAX = 50, CUSTOM_MAX = 20
  // words the owner can rename (Settings → Names): list names, one of each, field labels
  const TERM_KEYS = ['products', 'customers', 'suppliers', 'product', 'customer', 'supplier', ...new Set(Object.values(fields).flat().map((f) => 'f_' + f))]

  /** The owner's own fields on a list: [{key: 'c_…', label, type: 'text' | 'number'}]. */
  const customOf = (state, kind) => (state && state.custom && state.custom[kind]) || []
  /** Every field of a list: the built-in ones, then the owner's own. */
  const fieldsOf = (state, kind) => [...fields[kind], ...customOf(state, kind).map((c) => c.key)]
  const isNum = (state, kind, f) => (kind === 'products' && f in numeric) || customOf(state, kind).some((c) => c.key === f && c.type === 'number')

  const blank = () => ({ version: 1, brand: { name: 'Wholesale Studio', subtitle: 'Your business, organized', accent: '#176e67', currency: 'USD' }, products: [], customers: [], suppliers: [] })
  const uid = () => globalThis.crypto?.randomUUID?.() || 'r-' + Date.now() + '-' + Math.random().toString(36).slice(2)
  const clone = (x) => JSON.parse(JSON.stringify(x))
  const clean = (x) => String(x ?? '').trim()
  const now = () => new Date().toISOString()

  /** "1,200.50", "$12", "฿ 300", "12,5" (comma as decimal mark) → "1200.5" · "" stays "" · anything else throws. */
  function parseNumber(v, field = 'price', { neg = false } = {}) {
    let s = clean(v).replace(/[\s\u00a0]/g, '').replace(/^(?:US\$|S\$|A\$|RM|[A-Z]{3}|[$€£¥฿₫₭៛₹])(?=\d)/i, '').replace(/(?<=\d)(?:[A-Z]{3}|[$€£¥฿₫₭៛₹]|บาท)$/i, '')
    if (s === '') return ''
    const minus = /^-/.test(s)
    if (minus && !neg) throw Error(label(field) + ' cannot be negative')
    if (minus) s = s.slice(1)
    if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, '')            // 1,200.50
    else if (/^\d{1,3}(\.\d{3})+,\d+$/.test(s) || /^\d{1,3}(\.\d{3}){2,}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.')   // 1.200,50 · 1.200.000
    else if (/^\d+,\d{1,2}$/.test(s)) s = s.replace(',', '.')                    // 12,5
    const places = numeric[field] ?? 4
    if (!new RegExp('^\\d+(?:\\.\\d{1,' + places + '})?$').test(s)) throw Error(label(field) + ' must be a number, like 12 or 12.50')
    const n = Number(s)
    if (!Number.isFinite(n) || n > 1e9) throw Error(label(field) + ' is too large')
    return String(minus && n ? -n : n)
  }
  const label = (f) => f[0].toUpperCase() + f.slice(1)

  function normalize(kind, raw, state) {
    if (!fields[kind] || !raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('Invalid record')
    const out = {}
    for (const f of fields[kind]) {
      let v = clean(raw[f])
      if (v.length > 4000) throw Error(label(f) + ' is too long')
      if (required[kind].includes(f) && !v) throw Error(label(f) + ' is required')
      if (f in numeric && kind === 'products') v = parseNumber(v, f)
      out[f] = v
    }
    for (const c of customOf(state, kind)) {
      let v = clean(raw[c.key])
      if (v.length > 4000) throw Error(c.label + ' is too long')
      if (c.type === 'number') v = parseNumber(v, c.label, { neg: true })
      out[c.key] = v
    }
    if (kind === 'products') {
      out.unit = out.unit || 'each'
      const c = (out.currency || 'USD').toUpperCase()
      out.currency = currencies.includes(c) ? c : currencyIn(c) || c
      if (/^[\d\s.,]+$/.test(out.currency)) throw Error('Currency ' + out.currency + ' is a number. Set Currency to “Every row: …” instead of a column.')
      if (!currencies.includes(out.currency)) throw Error('Currency ' + out.currency + ' is not in the list')
    }
    return out
  }

  const skuTaken = (rows, sku, exceptId) => !!sku && rows.some((p) => p.id !== exceptId && p.sku.toLowerCase() === sku.toLowerCase())

  function saveRecord(state, kind, raw, id) {
    const record = normalize(kind, raw, state), next = clone(state)
    if (kind === 'products' && skuTaken(next.products, record.sku, id)) throw Error('SKU ' + record.sku + ' already exists')
    const index = id ? next[kind].findIndex((r) => r.id === id) : -1
    if (id && index < 0) throw Error('Record not found')
    if (!id && next[kind].length >= LIMIT) throw Error('Limit: ' + LIMIT + ' records in one list')
    const row = { ...record, id: id || uid(), updatedAt: now() }
    if (index < 0) next[kind].push(row)
    else next[kind][index] = row
    return next
  }

  function removeRecord(state, kind, id) { return removeMany(state, kind, [id]) }
  /** Removed records go to the bin (newest first, up to BIN_MAX), where they can be put back. */
  function removeMany(state, kind, ids) {
    if (!fields[kind]) throw Error('Invalid collection')
    const gone = new Set(ids), next = clone(state), at = now()
    const out = next[kind].filter((r) => gone.has(r.id))
    next[kind] = next[kind].filter((r) => !gone.has(r.id))
    if (out.length) next.bin = [...out.map((record) => ({ kind, record, at })), ...(next.bin || [])].slice(0, BIN_MAX)
    return next
  }
  /** Put records from the bin back in their lists. ids: record ids. Gives {state, restored, skipped: [message]}. */
  function restoreFromBin(state, ids) {
    const want = new Set(ids), next = clone(state), skipped = []
    let restored = 0
    next.bin = (next.bin || []).filter((b) => {
      if (!want.has(b.record.id)) return true
      if (!fields[b.kind]) return false
      const list = next[b.kind]
      if (list.some((r) => r.id === b.record.id)) { restored++; return false }   // already back (undo)
      let row
      try { row = normalize(b.kind, b.record, next) } catch (e) { skipped.push((b.record.name || 'A record') + ': ' + e.message); return true }
      if (b.kind === 'products' && skuTaken(list, row.sku)) { skipped.push(row.name + ': SKU ' + row.sku + ' is used by another product'); return true }
      if (list.length >= LIMIT) { skipped.push(row.name + ': the list is full'); return true }
      list.push({ ...row, id: b.record.id, updatedAt: now() })
      restored++
      return false
    })
    return { state: next, restored, skipped }
  }
  /** Delete from the bin for good. ids: record ids, or null for everything in it. */
  function emptyBin(state, ids = null) {
    const next = clone(state), want = ids && new Set(ids)
    next.bin = want ? (next.bin || []).filter((b) => !want.has(b.record.id)) : []
    return next
  }

  /** A copy of each record, placed right after it. Copies of products get SKU-2, SKU-3 … so the SKU stays unique. */
  function duplicate(state, kind, ids) {
    const next = clone(state), want = new Set(ids), out = []
    for (const r of next[kind]) {
      out.push(r)
      if (!want.has(r.id)) continue
      const copy = { ...r, id: uid(), updatedAt: now() }
      if (kind === 'products' && r.sku) {
        let n = 2
        while (skuTaken([...next.products, ...out], r.sku + '-' + n)) n++
        copy.sku = r.sku + '-' + n
      } else if (!r.sku) copy.name = r.name + ' (copy)'
      out.push(copy)
    }
    if (out.length > LIMIT) throw Error('Limit: ' + LIMIT + ' records in one list')
    next[kind] = out
    return next
  }

  /** Changes to many records in one step. edit(row) gives the new raw row; a row that fails names itself. */
  function changeMany(state, kind, ids, edit) {
    const want = new Set(ids), next = clone(state)
    let changed = 0
    next[kind] = next[kind].map((r) => {
      if (!want.has(r.id)) return r
      let row
      try { row = normalize(kind, edit({ ...r }), next) } catch (e) { throw Error((r.name || 'A record') + ': ' + e.message) }
      if (fieldsOf(next, kind).every((f) => row[f] === (r[f] ?? ''))) return r
      changed++
      return { ...row, id: r.id, updatedAt: now() }
    })
    if (kind === 'products') {
      const seen = new Set()
      for (const p of next.products) {
        const k = p.sku.toLowerCase()
        if (k && seen.has(k)) throw Error('SKU ' + p.sku + ' would be used twice')
        seen.add(k)
      }
    }
    return { state: next, changed }
  }

  /** Set one field to one value on many records. */
  const setField = (state, kind, ids, field, value) => {
    if (!fieldsOf(state, kind).includes(field)) throw Error('Unknown field')
    if (field === 'sku' && clean(value) && ids.length > 1) throw Error('Each product needs its own SKU')
    return changeMany(state, kind, ids, (r) => ({ ...r, [field]: value }))
  }

  /** Raise or lower a number field: by percent or by an amount, then round. round: '' | '1' | '0.5' | '.99' | '0.05' */
  function adjustNumbers(state, ids, { field = 'price', by = 'pct', value, round = '' }) {
    const v = Number(String(value).replace(',', '.'))
    if (!Number.isFinite(v)) throw Error('Enter a number, like 10 or -5')
    if (!(field in numeric)) throw Error('Unknown field')
    return changeMany(state, 'products', ids, (r) => {
      if (r[field] === '') return r
      let n = by === 'pct' ? Number(r[field]) * (1 + v / 100) : by === 'set' ? v : Number(r[field]) + v
      if (n < 0) n = 0
      n = roundTo(n, round)
      return { ...r, [field]: String(Number(n.toFixed(numeric[field]))) }
    })
  }
  function roundTo(n, round) {
    if (round === '1') return Math.round(n)
    if (round === '0.5') return Math.round(n * 2) / 2
    if (round === '0.05') return Math.round(n * 20) / 20
    if (round === '.99') return Math.max(0.99, Math.ceil(n - 1e-9) - 0.01)   // up to the next .99: 3.41 → 3.99, 11 → 10.99
    if (round === '10') return Math.round(n / 10) * 10
    return Math.round(n * 10000) / 10000
  }

  /** Find text and replace it, in one field or every text field ('*'). Gives {state, changed, hits}. */
  function replaceText(state, kind, ids, field, find, replace, { matchCase = false, whole = false } = {}) {
    if (!find) throw Error('Enter the text to find')
    const flags = matchCase ? 'g' : 'gi', esc = find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const re = new RegExp(whole ? '^' + esc + '$' : esc, flags)
    const targets = field === '*' ? fieldsOf(state, kind) : [field]
    let hits = 0
    const r = changeMany(state, kind, ids, (row) => {
      for (const f of targets) {
        const s = String(row[f] ?? '')
        const m = s.match(re)
        if (m) { hits += m.length; row[f] = s.replace(re, () => replace) }
      }
      return row
    })
    return { ...r, hits }
  }

  /** Paste a block of cells (rows × columns of text) into the sheet at (rowIndex, field), over the rows in the
      order shown (order: ids). Rows past the end become new records when addRows. One step to undo. */
  function pasteBlock(state, kind, order, rowIndex, field, matrix, { addRows = true, cols = fieldsOf(state, kind) } = {}) {
    const c0 = cols.indexOf(field)
    if (c0 < 0) throw Error('Unknown field')
    if (!matrix.length) throw Error('Nothing to paste')
    if (matrix.length > 5000) throw Error('Paste limit: 5,000 rows')
    let next = clone(state), updated = 0, added = 0
    const byId = new Map(next[kind].map((r, i) => [r.id, i]))
    const edits = new Map(), news = []
    matrix.forEach((cells, i) => {
      const id = order[rowIndex + i]
      const patch = {}
      cells.forEach((v, j) => { if (cols[c0 + j]) patch[cols[c0 + j]] = v })
      if (id && byId.has(id)) edits.set(id, patch)
      else if (addRows && cells.some((x) => clean(x))) news.push(patch)
    })
    if (edits.size) {
      const r = changeMany(next, kind, [...edits.keys()], (row) => ({ ...row, ...edits.get(row.id) }))
      next = r.state; updated = r.changed
    }
    for (const patch of news) {
      const raw = { currency: next.brand.currency, ...patch }
      if (!clean(raw.name)) throw Error('A new row needs a name. Paste the name column too, or add the rows first.')
      try { next = saveRecord(next, kind, raw) } catch (e) { throw Error((clean(raw.name) || 'New row') + ': ' + e.message) }
      added++
    }
    return { state: next, updated, added }
  }

  /** Tab, semicolon or comma: whichever splits the first line into the most columns. */
  function detectDelimiter(text) {
    const first = String(text).replace(/^﻿/, '').split(/\r?\n/).find((l) => l.trim()) || ''
    const count = (d) => first.split(d).length
    return ['\t', ';', ','].reduce((best, d) => (count(d) > count(best) ? d : best), ',')
  }

  function parseCSV(input, delimiter) {
    delimiter = delimiter || detectDelimiter(input)
    if (![',', '\t', ';'].includes(delimiter)) throw Error('Unsupported delimiter')
    const s = String(input).replace(/^﻿/, '')
    if (s.length > 2e6) throw Error('File is over 2 MB')
    const rows = []
    let row = [], cell = '', quoted = false, closed = false
    const push = () => { row.push(cell); cell = ''; closed = false }
    const end = () => { push(); if (row.some((x) => x.trim())) rows.push(row); row = [] }
    for (let i = 0; i < s.length; i++) {
      const c = s[i]
      if (quoted) {
        if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i++ } else { quoted = false; closed = true } } else cell += c
        continue
      }
      if (c === '"' && !cell && !closed) { quoted = true; continue }
      if (c === delimiter) { push(); continue }
      if (c === '\r' || c === '\n') { if (c === '\r' && s[i + 1] === '\n') i++; end(); continue }
      if (closed || (c === '"' && delimiter !== '\t')) throw Error('A quotation mark is out of place on line ' + (rows.length + 1))
      cell += c
    }
    if (quoted) throw Error('A quotation mark is never closed')
    if (cell || row.length || closed) end()
    if (!rows.length) throw Error('Nothing to bring in')
    const headers = rows.shift().map((x) => x.trim())
    if (headers.some((x) => !x)) throw Error('Every column in the first row needs a name')
    if (new Set(headers.map((x) => x.toLowerCase())).size !== headers.length) throw Error('Two columns in the first row have the same name')
    if (rows.length > 5000) throw Error('Limit: 5,000 rows at a time')
    // short rows (a spreadsheet drops empty cells at the end of a line) are padded; long ones are refused
    const bad = rows.findIndex((r) => r.length > headers.length)
    if (bad >= 0) throw Error('Line ' + (bad + 2) + ' has more columns than the first row')
    return { headers, rows: rows.map((r) => (r.length < headers.length ? [...r, ...Array(headers.length - r.length).fill('')] : r)) }
  }

  /** Cells copied from a spreadsheet: tab between cells, a line per row. Quoted cells (with line breaks) kept. */
  function parseCells(text) {
    const s = String(text).replace(/\r\n?/g, '\n').replace(/\n$/, '')
    const rows = [[]]
    let cell = '', quoted = false
    for (let i = 0; i < s.length; i++) {
      const c = s[i]
      if (quoted) {
        if (c === '"' && s[i + 1] === '"') { cell += '"'; i++ } else if (c === '"' && (i + 1 === s.length || s[i + 1] === '\t' || s[i + 1] === '\n')) quoted = false
        else cell += c
      } else if (c === '"' && cell === '') quoted = true
      else if (c === '\t') { rows[rows.length - 1].push(cell); cell = '' }
      else if (c === '\n') { rows[rows.length - 1].push(cell); cell = ''; rows.push([]) }
      else cell += c
    }
    rows[rows.length - 1].push(cell)
    return rows
  }

  const ALIASES = {
    sku: ['sku', 'itemcode', 'productcode', 'code', 'barcode', 'ref', 'reference', 'partnumber', 'partno', 'รหัส', 'รหัสสินค้า'],
    name: ['name', 'product', 'productname', 'รายการ', 'รายละเอียด', 'customer', 'customername', 'supplier', 'suppliername', 'description', 'item', 'itemname', 'title', 'company', 'ชื่อ', 'ชื่อสินค้า', 'สินค้า', 'ลูกค้า'],
    price: ['price', 'unitprice', 'sellingprice', 'saleprice', 'retail', 'retailprice', 'wholesale', 'wholesaleprice', 'ราคา', 'ราคาขาย'],
    cost: ['cost', 'unitcost', 'costprice', 'buyprice', 'purchaseprice', 'ทุน', 'ต้นทุน', 'ราคาทุน'],
    stock: ['stock', 'qty', 'quantity', 'onhand', 'instock', 'inventory', 'จำนวน', 'คงเหลือ', 'สต็อก'],
    category: ['category', 'type', 'group', 'department', 'หมวด', 'หมวดหมู่', 'ประเภท'],
    unit: ['unit', 'uom', 'units', 'หน่วย'],
    currency: ['currency', 'currencycode', 'สกุลเงิน'],
    contact: ['contact', 'contactperson', 'contactname', 'person', 'ผู้ติดต่อ'],
    phone: ['phone', 'telephone', 'mobile', 'tel', 'phonenumber', 'โทร', 'เบอร์', 'เบอร์โทร', 'โทรศัพท์'],
    email: ['email', 'emailaddress', 'mail', 'e-mail', 'อีเมล'],
    address: ['address', 'street', 'location', 'ที่อยู่'],
    notes: ['notes', 'note', 'remarks', 'comment', 'comments', 'หมายเหตุ'],
  }
  const norm = (x) => String(x).toLowerCase().replace(/[^a-z0-9฀-๿]/g, '')
  /** The header that best matches each field, or '' — {field: header}. state: for the owner's own fields and names. */
  function guessMapping(kind, headers, state) {
    const out = {}, used = new Set(), own = Object.fromEntries(customOf(state, kind).map((c) => [c.key, [c.label]]))
    const renamed = (f) => (state && state.terms && state.terms['f_' + f] ? [state.terms['f_' + f]] : [])
    const pass = (test) => {
      for (const f of fieldsOf(state, kind)) {
        if (out[f]) continue
        const names = [...(own[f] || ALIASES[f] || [f]), ...renamed(f)].map(norm).filter(Boolean)
        const h = headers.find((x) => !used.has(x) && test(norm(x), names))
        if (h) { out[f] = h; used.add(h) }
      }
    }
    pass((h, names) => names.includes(h))                                                  // "Price"
    pass((h, names) => names.some((n) => n.length >= 3 && (h.startsWith(n) || h.endsWith(n))))   // "Price (฿)", "รายการ / Description"
    if (kind === 'products' && !out.currency) {                                             // "THB / บาท", "Price (฿)"
      const h = headers.find((x) => currencyIn(x))
      if (h) {
        out.currency = '=' + currencyIn(h)
        if (!used.has(h) && !out.price) { out.price = h; used.add(h) }
      }
    }
    for (const f of fieldsOf(state, kind)) out[f] = out[f] || ''
    return out
  }

  /** "=THB": the same currency for every row, in place of a column. */
  const everyRow = (h) => typeof h === 'string' && h[0] === '=' && currencies.includes(h.slice(1))
  /** Column choices remembered for files with the same column names (Bring in data). */
  const importKey = (kind, headers) => kind + '|' + headers.map(norm).sort().join('|')
  function savedImport(state, kind, headers) {
    const m = state && state.imports && state.imports[importKey(kind, headers)]
    if (!m) return null
    const all = fieldsOf(state, kind), out = {}
    for (const f of all) out[f] = headers.includes(m[f]) || everyRow(m[f]) ? m[f] : ''
    if (out.currency && !everyRow(out.currency) && all.some((f) => f !== 'currency' && out[f] === out.currency))
      out.currency = currencyIn(out.currency) ? '=' + currencyIn(out.currency) : ''
    return out
  }
  function rememberImport(state, kind, headers, mapping) {
    const next = clone(state), key = importKey(kind, headers)
    const keep = Object.fromEntries(Object.entries(mapping).filter(([f, h]) => fieldsOf(state, kind).includes(f) && (headers.includes(h) || everyRow(h))))
    const rest = Object.entries(next.imports || {}).filter(([k]) => k !== key).slice(-(IMPORTS_MAX - 1))
    next.imports = Object.fromEntries([...rest, [key, keep]])
    return next
  }

  /** mode 'skip': a product whose SKU is already there is skipped. mode 'update': it is updated from the mapped
      columns that have a value; empty cells leave the field as it is. */
  function previewImport(state, kind, parsed, mapping, mode = 'skip') {
    if (!fields[kind]) throw Error('Invalid collection')
    for (const f of required[kind]) if (!mapping[f] && !(mode === 'update' && mapping.sku)) throw Error('Choose the column with the ' + f)
    const existing = new Map(kind === 'products' ? state.products.filter((x) => x.sku).map((x) => [x.sku.toLowerCase(), x]) : [])
    const seen = new Set()
    return parsed.rows.map((r, i) => {
      try {
        const raw = {}
        for (const f of fieldsOf(state, kind)) { const idx = parsed.headers.indexOf(mapping[f]); if (idx >= 0) raw[f] = r[idx] }
        if (everyRow(mapping.currency)) raw.currency = mapping.currency.slice(1)
        const key = kind === 'products' ? clean(raw.sku).toLowerCase() : ''
        if (key && seen.has(key)) return { line: i + 2, status: 'skip', message: 'SKU appears twice in this file' }
        if (key) seen.add(key)
        const old = key && existing.get(key)
        if (old) {
          if (mode !== 'update') return { line: i + 2, status: 'skip', message: 'SKU already exists', record: normalize(kind, old, state) }
          const patch = Object.fromEntries(Object.entries(raw).filter(([, v]) => clean(v)))
          const record = normalize(kind, { ...old, ...patch }, state)
          const diff = fieldsOf(state, kind).filter((f) => record[f] !== (old[f] ?? ''))
          return diff.length ? { line: i + 2, status: 'update', id: old.id, record, diff } : { line: i + 2, status: 'same', record, message: 'No change' }
        }
        if (kind === 'products' && !clean(raw.currency)) raw.currency = state.brand.currency
        return { line: i + 2, status: 'new', record: normalize(kind, raw, state) }
      } catch (e) { return { line: i + 2, status: 'error', message: e.message } }
    })
  }

  /** skipErrors: bring in the good rows and leave the rows with errors out. */
  function appendImport(state, kind, preview, { skipErrors = false } = {}) {
    if (!skipErrors && preview.some((r) => r.status === 'error')) throw Error('Fix the rows with errors, or choose to leave them out')
    const next = clone(state)
    const seen = new Set(kind === 'products' ? next.products.filter((x) => x.sku).map((x) => x.sku.toLowerCase()) : [])
    const at = new Map(next[kind].map((r, i) => [r.id, i]))
    for (const r of preview) {
      if (r.status === 'update') {
        const i = at.get(r.id)
        if (i === undefined) throw Error('The list changed while you were looking. Review again.')
        next[kind][i] = { ...normalize(kind, r.record, next), id: r.id, updatedAt: now() }
      } else if (r.status === 'new') {
        const record = normalize(kind, r.record, next)
        if (kind === 'products' && record.sku) {
          const key = record.sku.toLowerCase()
          if (seen.has(key)) throw Error('The list changed while you were looking. Review again.')
          seen.add(key)
        }
        next[kind].push({ ...record, id: uid(), updatedAt: now() })
      }
    }
    if (next[kind].length > LIMIT) throw Error('Limit: ' + LIMIT + ' records in one list')
    return next
  }

  function csv(rows) {
    return rows.map((r) => r.map((v) => {
      let s = String(v ?? '')
      if (/^[\s]*[=+@-]/.test(s) || /^[\t\r\n]/.test(s)) s = "'" + s
      return '"' + s.replace(/"/g, '""') + '"'
    }).join(',')).join('\r\n')
  }
  /** Tab-separated cells for pasting into Excel, Sheets or Numbers. A cell starting with = + - @ gets a ' in front,
      so a spreadsheet reads it as text and not as a formula. */
  const tsv = (rows) => rows.map((r) => r.map((v) => {
    let s = String(v ?? '')
    if (/^[\s]*[=+@-]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s
    return /[\t\n"]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s
  }).join('\t')).join('\n')

  /** Rows matching a search (every word, any field), a category, and sorted by a field. */
  function view(state, kind, { q = '', category = '', sort = '', dir = 'asc' } = {}) {
    const words = clean(q).toLowerCase().split(/\s+/).filter(Boolean), all = fieldsOf(state, kind)
    let rows = state[kind].filter((r) => (!category || (r.category || '') === category) &&
      words.every((w) => all.some((f) => String(r[f] ?? '').toLowerCase().includes(w))))
    if (sort && all.includes(sort)) {
      const num = isNum(state, kind, sort), m = dir === 'desc' ? -1 : 1
      const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })
      rows = rows.slice().sort((a, b) => {
        const x = a[sort] ?? '', y = b[sort] ?? ''
        if (x === '' && y !== '') return 1
        if (y === '' && x !== '') return -1
        return m * (num ? Number(x) - Number(y) : collator.compare(x, y))
      })
    }
    return rows
  }
  /** Every list at once: {products: [...], customers: [...], suppliers: [...]}, up to max rows each. */
  function searchAll(state, q, max = 50) {
    const out = {}
    for (const kind of Object.keys(fields)) out[kind] = clean(q) ? view(state, kind, { q }).slice(0, max) : []
    return out
  }
  const categories = (state) => [...new Set(state.products.map((p) => p.category).filter(Boolean))].sort((a, b) => a.localeCompare(b))

  function brand(raw) {
    const b = { name: clean(raw.name), subtitle: clean(raw.subtitle), accent: clean(raw.accent), currency: clean(raw.currency) }
    const logo = clean(raw.logo)
    if (logo) {
      if (!/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(logo)) throw Error('The logo must be a PNG, JPEG, WebP or GIF picture')
      if (logo.length > 300000) throw Error('The logo is too large: under 200 KB, please')
      b.logo = logo
    }
    if (!b.name || b.name.length > 64) throw Error('The name needs 1 to 64 characters')
    if (b.subtitle.length > 100) throw Error('The subtitle is over 100 characters')
    if (!/^#[a-f0-9]{6}$/i.test(b.accent)) throw Error('Pick a colour')
    if (!currencies.includes(b.currency)) throw Error('Pick a currency')
    return b
  }

  /** The owner's own fields for one list, checked: [{key?, label, type}] → [{key, label, type}]. New ones get a key. */
  function checkCustom(kind, list) {
    if (!Array.isArray(list) || list.length > CUSTOM_MAX) throw Error('Up to ' + CUSTOM_MAX + ' fields of your own on a list')
    const keys = new Set(), labels = new Set(fields[kind].map((f) => f.toLowerCase()))
    return list.map((c) => {
      const lab = clean(c && c.label), type = c && c.type === 'number' ? 'number' : 'text'
      if (!lab || lab.length > 40) throw Error('A field name needs 1 to 40 characters')
      if (labels.has(lab.toLowerCase())) throw Error('Two fields are called ' + lab)
      labels.add(lab.toLowerCase())
      let key = clean(c.key)
      if (key && !/^c_[a-z0-9]{1,12}$/.test(key)) throw Error('Invalid field')
      if (!key) do key = 'c_' + Math.random().toString(36).slice(2, 8); while (keys.has(key))
      if (keys.has(key)) throw Error('Invalid field')
      keys.add(key)
      return { key, label: lab, type }
    })
  }
  /** Set the owner's own fields on a list. A field taken away takes its values with it (one step to undo). */
  function setCustom(state, kind, list) {
    if (!fields[kind]) throw Error('Invalid collection')
    const next = clone(state), was = customOf(state, kind), now_ = checkCustom(kind, list)
    for (const c of now_) { const old = was.find((x) => x.key === c.key); if (old && old.type !== c.type && c.type === 'number') {
      for (const r of next[kind]) { try { r[c.key] = parseNumber(r[c.key] ?? '', c.label, { neg: true }) } catch { throw Error(c.label + ': ' + (r.name || 'a record') + ' has “' + r[c.key] + '”, which is not a number') } }
    } }
    const keep = new Set(now_.map((c) => c.key))
    for (const r of next[kind]) for (const c of was) if (!keep.has(c.key)) delete r[c.key]
    next.custom = { ...(next.custom || {}), [kind]: now_ }
    return next
  }
  /** The owner's names for lists and fields. Empty = the app's own word. */
  function setTerms(state, terms) {
    const next = clone(state), out = {}
    for (const [k, v] of Object.entries(terms || {})) {
      if (!TERM_KEYS.includes(k)) continue
      const w = clean(v)
      if (w.length > 40) throw Error('A name is over 40 characters')
      if (w) out[k] = w
    }
    next.terms = out
    return next
  }
  /** Built-in fields a list does not use: left out of the sheet, forms and files. Their values stay. */
  function setHidden(state, kind, list) {
    const next = clone(state)
    next.hidden = { ...(next.hidden || {}), [kind]: (list || []).filter((f) => fields[kind].includes(f) && !required[kind].includes(f)) }
    return next
  }

  function validateBackup(input) {
    if (!input || input.version !== 1) throw Error('This is not a Wholesale Studio backup')
    const out = blank()
    out.brand = brand(input.brand || {})
    if (input.custom) for (const kind of Object.keys(fields)) if (input.custom[kind]) out.custom = { ...(out.custom || {}), [kind]: checkCustom(kind, input.custom[kind]) }
    if (input.terms) out.terms = setTerms(out, input.terms).terms
    if (input.hidden) for (const kind of Object.keys(fields)) if (Array.isArray(input.hidden[kind])) out.hidden = setHidden(out, kind, input.hidden[kind]).hidden
    if (input.imports && typeof input.imports === 'object') {
      out.imports = Object.fromEntries(Object.entries(input.imports).slice(-IMPORTS_MAX).filter(([k, m]) => typeof k === 'string' && k.length < 2000 && m && typeof m === 'object')
        .map(([k, m]) => [k, Object.fromEntries(Object.entries(m).filter(([f, h]) => typeof f === 'string' && typeof h === 'string').map(([f, h]) => [f.slice(0, 20), h.slice(0, 200)]))]))
    }
    if (input.bin) {
      if (!Array.isArray(input.bin) || input.bin.length > BIN_MAX) throw Error('Invalid bin')
      out.bin = input.bin.filter((b) => b && fields[b.kind] && b.record && typeof b.record.id === 'string').map((b) => {
        try { return { kind: b.kind, record: { ...normalize(b.kind, b.record, out), id: b.record.id, updatedAt: clean(b.record.updatedAt) }, at: clean(b.at) } } catch { return null }
      }).filter(Boolean)
    }
    for (const kind of Object.keys(fields)) {
      if (!Array.isArray(input[kind]) || input[kind].length > LIMIT) throw Error('Invalid ' + kind)
      const ids = new Set(), skus = new Set()
      out[kind] = input[kind].map((r) => {
        const row = normalize(kind, r, out)
        if (typeof r.id !== 'string' || !r.id || ids.has(r.id)) throw Error('Duplicate or missing record ID')
        ids.add(r.id)
        if (kind === 'products') {
          const k = row.sku.toLowerCase()
          if (k && skus.has(k)) throw Error('Duplicate SKU ' + row.sku)
          skus.add(k)
        }
        return { ...row, id: r.id, updatedAt: clean(r.updatedAt) }
      })
    }
    return out
  }

  /** A few records to try the app with. */
  function sample(state) {
    let s = clone(state)
    const cur = s.brand.currency
    const add = (k, r) => { s = saveRecord(s, k, r) }
    ;[['PN-A5', 'Notebook A5, lined', 'Paper', 'each', '2.40', '1.10', '320'], ['PN-A4', 'Notebook A4, squared', 'Paper', 'each', '3.10', '1.45', '180'],
      ['PC-HB', 'Pencil HB', 'Writing', 'box of 12', '4.80', '2.20', '96'], ['PN-BL', 'Ballpoint pen, blue', 'Writing', 'box of 50', '11.50', '5.90', '40'],
      ['ER-01', 'Eraser, white', 'Writing', 'box of 30', '6.00', '2.75', '55'], ['TP-18', 'Packing tape 48 mm', 'Packing', 'roll', '1.20', '0.55', '600'],
      ['BX-S', 'Shipping box, small', 'Packing', 'bundle of 25', '9.90', '4.60', '0'], ['BX-L', 'Shipping box, large', 'Packing', 'bundle of 10', '12.50', '6.10', '22']]
      .forEach(([sku, name, category, unit, price, cost, stock]) => { if (!skuTaken(s.products, sku)) add('products', { sku, name, category, unit, price, cost, stock, currency: cur }) })
    ;[['Lotus Stationery', 'Mai', 'orders@example.com', '+66 80 000 0001', 'Chiang Rai'], ['Riverside School Shop', 'Tom', 'shop@example.org', '+66 80 000 0002', 'Chiang Mai'],
      ['Corner Copy Centre', 'Ploy', '', '+66 80 000 0003', 'Phayao']].forEach(([name, contact, email, phone, address]) => add('customers', { name, contact, email, phone, address }))
    ;[['Northern Paper Mill', 'Somchai', 'sales@example.net', '+66 53 000 000', 'Lampang'], ['Bangkok Pen Trading', 'Kanya', 'kanya@example.net', '+66 2 000 0000', 'Bangkok']]
      .forEach(([name, contact, email, phone, address]) => add('suppliers', { name, contact, email, phone, address }))
    return s
  }

  return { fields, required, numeric, currencies, TERM_KEYS, blank, parseNumber, normalize, saveRecord, removeRecord, removeMany, restoreFromBin, emptyBin,
    duplicate, setField, adjustNumbers, replaceText, pasteBlock, detectDelimiter, parseCSV, parseCells, guessMapping, currencyIn, savedImport, rememberImport,
    previewImport, appendImport, csv, tsv, view, searchAll, categories, brand, customOf, fieldsOf, isNum, setCustom, setTerms, setHidden,
    validateBackup, sample }
})
