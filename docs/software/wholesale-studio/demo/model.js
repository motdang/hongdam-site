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
    let s = clean(v).replace(/[\s\u00a0]/g, '').replace(/[.,]-$/, '')
      .replace(/^(?:US\$|S\$|A\$|RM|Rp|[A-Z]{3}|[$€£¥฿₫₭៛₹])(?=\d)/i, '').replace(/(?<=\d)(?:[A-Z]{3}|[$€£¥฿₫₭៛₹]|บาท|baht|kyats?|ကျပ်|đ|dong|euros?)$/i, '')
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

  /** Tab, semicolon or comma: whichever splits the first lines into the same number of columns most often
      (a title line above the table has none). */
  function detectDelimiter(text) {
    const lines = String(text).replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim()).slice(0, 30)
    const score = (d) => {
      const n = lines.map((l) => l.replace(/"[^"]*"/g, '').split(d).length - 1).filter((x) => x > 0)
      if (!n.length) return 0
      const most = n.sort((a, b) => n.filter((x) => x === b).length - n.filter((x) => x === a).length)[0]
      return n.filter((x) => x === most).length * 100 + most
    }
    return ['\t', ';', ','].reduce((best, d) => (score(d) > score(best) ? d : best), ',')
  }

  /** A file's bytes → text: UTF-8, UTF-16 (Excel's "Unicode text"), or Thai Windows (code page 874), else Western Windows. */
  function decodeText(bytes) {
    const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
    if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b.subarray(2))
    if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(b.subarray(2))
    try { return new TextDecoder('utf-8', { fatal: true }).decode(b).replace(/^﻿/, '') } catch { /* not UTF-8 */ }
    let thai = 0
    for (const x of b) if (x >= 0xa1 && x <= 0xfb) thai++
    return new TextDecoder(thai > b.length / 20 ? 'windows-874' : 'windows-1252').decode(b)
  }

  /** Text of a CSV, TSV or pasted cells → rows of cells, as they are: no heading row needed, quotes forgiven. */
  function readGrid(input, delimiter) {
    const s = String(input).replace(/^﻿/, '')
    if (s.length > 20e6) throw Error('File is over 20 MB')
    delimiter = delimiter || detectDelimiter(s)
    const rows = []
    let row = [], cell = '', quoted = false, closed = false
    const push = () => { row.push(cell); cell = ''; closed = false }
    const end = () => { push(); rows.push(row); row = [] }
    for (let i = 0; i < s.length; i++) {
      const c = s[i]
      if (quoted) {
        if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i++ } else { quoted = false; closed = true } } else cell += c
        continue
      }
      if (c === '"' && !cell.trim() && !closed) { cell = ''; quoted = true; continue }
      if (c === delimiter) { push(); continue }
      if (c === '\r' || c === '\n') { if (c === '\r' && s[i + 1] === '\n') i++; end(); continue }
      cell += c
    }
    if (cell || row.length || closed || quoted) end()
    return rows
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
    sku: ['sku', 'itemcode', 'productcode', 'code', 'barcode', 'ref', 'reference', 'partnumber', 'partno', 'itemno', 'itemnumber', 'stockcode', 'articleno', 'artikelnummer', 'artikelnr', 'artnr', 'รหัส', 'รหัสสินค้า',
      '货号', '编号', '编码', '商品编码', '产品编号', '品番', 'コード', '商品コード', 'mahang', 'masp', 'masanpham', 'ລະຫັດ', 'លេខកូដ', 'ကုဒ်'],
    name: ['name', 'product', 'productname', 'รายการ', 'รายละเอียด', 'customer', 'customername', 'supplier', 'suppliername', 'description', 'item', 'itemname', 'title', 'company', 'companyname',
      'shop', 'shopname', 'store', 'storename', 'business', 'businessname', 'vendor', 'ชื่อ', 'ชื่อสินค้า', 'สินค้า', 'ลูกค้า', 'ชื่อบริษัท', 'ชื่อร้าน', 'บริษัท', 'ร้าน', 'ผู้ขาย',
      '品名', '名称', '产品', '产品名称', '商品', '商品名', '商品名称', '公司', '客户', '供应商', 'tenhang', 'tensanpham', 'sanpham', 'khachhang', 'nhacungcap', 'congty',
      'bezeichnung', 'artikel', 'produkt', 'ຊື່', 'ຊື່ສິນຄ້າ', 'ឈ្មោះ', 'ផលិតផល', 'အမည်', 'ပစ္စည်း', 'ကုန်ပစ္စည်း'],
    price: ['price', 'unitprice', 'sellingprice', 'sellprice', 'saleprice', 'salesprice', 'retail', 'retailprice', 'wholesale', 'wholesaleprice', 'rate', 'mrp', 'ราคา', 'ราคาขาย', 'ราคาส่ง', 'ราคาปลีก', 'ราคาต่อหน่วย',
      '单价', '价格', '售价', '批发价', '零售价', '価格', '単価', 'giaban', 'dongia', 'giabanle', 'giabansi', 'preis', 'verkaufspreis', 'prix', 'precio', 'ລາຄາ', 'តម្លៃ', 'ဈေး', 'ဈေးနှုန်း'],
    cost: ['cost', 'unitcost', 'costprice', 'buyprice', 'purchaseprice', 'ทุน', 'ต้นทุน', 'ราคาทุน', '成本', '进价', '采购价', '原価', 'giavon', 'gianhap', 'einkaufspreis'],
    stock: ['stock', 'qty', 'quantity', 'onhand', 'instock', 'inventory', 'available', 'จำนวน', 'คงเหลือ', 'สต็อก', 'สต๊อก', '库存', '数量', '在庫', 'tonkho', 'soluong',
      'lagerbestand', 'bestand', 'lager', 'menge', 'ຈຳນວນ', 'ចំនួន', 'အရေအတွက်', 'လက်ကျန်'],
    category: ['category', 'type', 'group', 'department', 'section', 'หมวด', 'หมวดหมู่', 'ประเภท', '类别', '分类', '类型', 'カテゴリ', '分類', 'loai', 'nhom', 'danhmuc', 'kategorie', 'warengruppe',
      'ໝວດ', 'ប្រភេទ', 'အမျိုးအစား'],
    unit: ['unit', 'uom', 'units', 'หน่วย', '单位', '単位', 'donvi', 'donvitinh', 'dvt', 'einheit', 'ຫົວໜ່ວຍ', 'ឯកតា', 'ယူနစ်'],
    currency: ['currency', 'currencycode', 'สกุลเงิน'],
    contact: ['contact', 'contactperson', 'contactname', 'person', 'attn', 'ผู้ติดต่อ', 'ชื่อผู้ติดต่อ', '联系人', '担当者', 'nguoilienhe', 'ansprechpartner'],
    phone: ['phone', 'telephone', 'mobile', 'tel', 'phonenumber', 'mob', 'cell', 'whatsapp', 'โทร', 'เบอร์', 'เบอร์โทร', 'โทรศัพท์', 'มือถือ', 'เบอร์มือถือ', '电话', '手机', '電話',
      'sdt', 'sodienthoai', 'dienthoai', 'telefon', 'ໂທ', 'ទូរស័ព្ទ', 'ဖုန်း'],
    email: ['email', 'emailaddress', 'mail', 'e-mail', 'อีเมล', 'อีเมล์', '邮箱', '电子邮件', 'メール'],
    address: ['address', 'street', 'location', 'ที่อยู่', '地址', '住所', 'diachi', 'adresse', 'ທີ່ຢູ່', 'អាសយដ្ឋាន', 'လိပ်စာ'],
    notes: ['notes', 'note', 'remarks', 'remark', 'comment', 'comments', 'หมายเหตุ', '备注', '说明', '備考', 'ghichu', 'bemerkung', 'notiz', 'ໝາຍເຫດ', 'កំណត់ចំណាំ', 'မှတ်ချက်'],
  }
  // letters and numbers of any script; Vietnamese and other Latin accents dropped ("Giá bán" → "giaban")
  const norm = (x) => String(x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^\p{L}\p{N}\p{M}]/gu, '')
  /** The header that best matches each field, or '' — {field: header}. state: for the owner's own fields and names. */
  function guessMapping(kind, headers, state, rows) {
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
    if (rows && rows.length) byValues(kind, headers, rows, out, used)                    // "Column 1", or names in a language not above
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

  // ---- reading a table the way a person would ----
  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  const digits = (x) => x.replace(/\D/g, '').length
  const isPhone = (x) => /^[+(]?\d[\d\s().\/-]{6,}$/.test(x) && digits(x) >= 8 && digits(x) <= 15 && (/^[+(0]/.test(x) || /[\s().-]/.test(x))
  const isNumCell = (x) => { try { return parseNumber(x) !== '' } catch { return false } }
  const isCode = (x) => x.length <= 20 && /^[A-Za-z0-9][A-Za-z0-9._\/-]*$/.test(x) && /\d/.test(x) && /[A-Za-z-]/.test(x)
  const ROW_NO = ['no', '#', 'nr', 'ลำดับ', 'ที่', '序号', 'stt', 'item no'].map((x) => x.replace(/[^\p{L}\p{N}]/gu, ''))
  const TOTALS = ['total', 'totals', 'grandtotal', 'subtotal', 'sum', 'summe', 'gesamt', 'gesamtsumme', 'รวม', 'รวมทั้งสิ้น', 'รวมเงิน', 'รวมทั้งหมด', 'ยอดรวม', 'ยอดรวมทั้งสิ้น',
    '合计', '总计', '小计', '合計', 'tongcong', 'tong', 'စုစုပေါင်း', 'សរុប', 'ລວມ']
  function columnFacts(rows, i) {
    const v = rows.map((r) => clean(r[i])).filter(Boolean)
    const share = (test) => (v.length ? v.filter(test).length / v.length : 0)
    const ints = v.map((x) => (/^\d+$/.test(x) ? Number(x) : NaN))
    return { v, email: share((x) => EMAIL.test(x)), phone: share(isPhone), num: share(isNumCell), code: share(isCode), uniq: v.length ? new Set(v).size / v.length : 0,
      avg: v.length ? v.reduce((a, x) => a + x.length, 0) / v.length : 0, whole: share((x) => /^\d+$/.test(x)),
      seq: v.length >= 2 && ints[0] <= 1 && ints.every((n, j) => n === ints[0] + j) }   // 1, 2, 3 …: row numbers
  }
  /** Columns no name matched, read by what is in them: e-mails, phone numbers, codes, prices, the longest text. */
  function byValues(kind, headers, rows, out, used) {
    const facts = headers.map((h, i) => columnFacts(rows, i))
    const free = (test) => headers.findIndex((h, i) => !used.has(h) && facts[i].v.length && test(facts[i]))
    const take = (f, i) => { if (i >= 0 && !out[f]) { out[f] = headers[i]; used.add(headers[i]); return true } return false }
    if (fields[kind].includes('email') && !out.email) take('email', free((c) => c.email >= 0.6))
    if (fields[kind].includes('phone') && !out.phone) take('phone', free((c) => c.phone >= 0.6))
    if (kind === 'products') {
      if (!out.sku) take('sku', free((c) => c.code >= 0.8 && c.uniq >= 0.9))
      if (!out.price && take('price', free((c) => c.num >= 0.8 && !c.seq)) && !out.stock) take('stock', free((c) => c.num >= 0.8 && c.whole >= 0.9 && !c.seq))
    }
    if (!out.name) {
      let best = -1
      headers.forEach((h, i) => { const c = facts[i]; if (!used.has(h) && c.v.length && c.num < 0.5 && c.email < 0.5 && c.phone < 0.5 && (best < 0 || c.avg > facts[best].avg)) best = i })
      take('name', best)
    }
  }

  /** Rows of cells as found in a file → {headers, rows, notes}: finds the heading row under any title lines, names blank
      and repeated headings, leaves out headings repeated at page breaks and total lines, and turns section lines
      ("BEVERAGES" alone on a line) into a Section column. heads: 'auto', true (there is a heading row) or false (none). */
  function shapeTable(raw, { heads = 'auto' } = {}) {
    let rows = Array.from(raw || [], (r) => Array.from(r || [], (x) => String(x ?? '').replace(/\s+/g, ' ').trim())).filter((r) => r.some(Boolean))
    if (!rows.length) throw Error('Nothing to bring in')
    if (rows.length > 10000) throw Error('Limit: 10,000 rows at a time')
    const width = Math.max(...rows.map((r) => r.length))
    const cols = [...Array(width).keys()].filter((i) => rows.some((r) => r[i]))
    rows = rows.map((r) => cols.map((i) => r[i] || ''))
    const W = cols.length, notes = { title: [], repeats: 0, totals: 0, sections: 0, currency: '' }
    const allNames = Object.values(ALIASES).flat().map(norm)
    const hits = (r) => r.filter((x) => { const n = norm(x); return n && (allNames.includes(n) || allNames.some((a) => a.length >= 3 && (n.startsWith(a) || n.endsWith(a)))) }).length
    const looksHead = (r) => { const f = r.filter(Boolean); return f.length >= Math.min(2, W) && f.length >= W * 0.5 && f.every((x) => x.length <= 60 && !isNumCell(x) && !EMAIL.test(x) && !isPhone(x)) }
    let h = -1
    if (heads !== false) {
      const top = rows.slice(0, 15).map((r, i) => ({ i, ok: looksHead(r) && i < rows.length - 1, hits: hits(r) })).filter((x) => x.ok)
      const named = top.filter((x) => x.hits).sort((a, b) => b.hits - a.hits || a.i - b.i)[0]
      const plain = top.find((x) => !looksHead(rows[x.i + 1]) || rows.slice(x.i + 1).every(looksHead))
      h = named ? named.i : plain ? plain.i : heads === true ? 0 : -1
    }
    notes.title = rows.slice(0, Math.max(h, 0)).map((r) => r.filter(Boolean).join(' · '))
    notes.currency = currencyIn(notes.title.join(' '))
    const seen = new Map()
    const headers = (h >= 0 ? rows[h] : rows[0]).map((x, i) => {
      const base = (h >= 0 && x) || 'Column ' + (i + 1), c = (seen.get(base.toLowerCase()) || 0) + 1
      seen.set(base.toLowerCase(), c)
      return c > 1 ? base + ' ' + c : base
    })
    const body = rows.slice(h + 1), headKey = h >= 0 ? rows[h].join('\u0001').toLowerCase() : null
    const wide = body.filter((r) => r.filter(Boolean).length >= 2)
    const avg = wide.length ? wide.reduce((a, r) => a + r.filter(Boolean).length, 0) / wide.length : 0
    const out = []
    let section = ''
    for (const r of body) {
      const f = r.filter(Boolean)
      if (headKey && r.join('\u0001').toLowerCase() === headKey) { notes.repeats++; continue }
      if (TOTALS.includes(norm(f[0]).replace(/:$/, '')) && f.slice(1).every(isNumCell)) { notes.totals++; continue }
      if (f.length === 1 && W >= 3 && avg >= 2.5 && !isNumCell(f[0])) { section = f[0].replace(/:$/, ''); notes.sections++; continue }
      out.push({ r, section })
    }
    if (!out.length) throw Error('Nothing to bring in')
    const secHead = notes.sections ? (headers.some((x) => x.toLowerCase() === 'section') ? 'Section 2' : 'Section') : null
    return { headers: secHead ? [...headers, secHead] : headers, rows: out.map((x) => (secHead ? [...x.r, x.section] : x.r)), notes }
  }

  /** A table and a list → what bringing it in will do: the column for each field (remembered, or guessed), prices with
      their unit split ("45 บาท/ขวด"), "120.000" read as 120000 where dots mark thousands, the currency from signs next to
      the prices or the title, and a field of the owner's own for each column left over (keep: the columns to keep).
      → {state (with the new fields), mapping, table, added (the columns that became fields)} */
  function planImport(state, kind, table, { mapping = null, keep = null } = {}) {
    const t = { headers: [...table.headers], rows: table.rows.map((r) => [...r]), notes: table.notes }
    const m = { ...(mapping || savedImport(state, kind, t.headers) || guessMapping(kind, t.headers, state, t.rows)) }
    const col = (f) => t.headers.indexOf(m[f])
    if (kind === 'products') {
      for (const f of ['price', 'cost']) {
        const i = col(f), per = /^(.*\d.*?)\s*\/\s*([^\d\/]{1,20})$/
        if (i < 0) continue
        const v = t.rows.map((r) => r[i]).filter(Boolean)
        if (!v.length || v.filter((x) => per.test(x)).length < v.length / 2) continue
        const name = 'Unit (' + m[f] + ')'
        t.headers.push(name)
        t.rows = t.rows.map((r) => { const x = per.exec(r[i] || ''), n = [...r]; if (x) n[i] = x[1]; n.push(x ? x[2].trim() : ''); return n })
        if (!m.unit) m.unit = name
      }
      for (const f of ['price', 'cost', 'stock']) {
        const i = col(f)
        if (i < 0) continue
        const v = t.rows.map((r) => String(r[i] || '').replace(/[^\d.,]/g, '')).filter(Boolean)
        if (v.some((x) => /^\d{1,3}(\.\d{3})+$/.test(x)) && v.every((x) => /^\d{1,3}(\.\d{3})*(,\d+)?$/.test(x) || /^\d{1,3}$/.test(x)))
          t.rows = t.rows.map((r) => { const n = [...r]; n[i] = String(n[i] || '').replace(/(?<=\d)\.(?=\d{3}(?!\d))/g, ''); return n })
      }
      if (!m.currency) {
        const cells = ['price', 'cost'].map(col).filter((i) => i >= 0).flatMap((i) => t.rows.map((r) => r[i]).filter(Boolean))
        const codes = cells.map(currencyIn).filter(Boolean)
        if (codes.length && codes.length >= cells.length / 2 && new Set(codes).size === 1) m.currency = '=' + codes[0]
        else if (t.notes && t.notes.currency) m.currency = '=' + t.notes.currency
        else {                                                                              // a price list in Thai, Burmese, Lao or Vietnamese
          const text = [...t.headers, ...t.rows.slice(0, 50).flat()].join(' ')
          const script = /[\u0e00-\u0e7f]/.test(text) ? 'THB' : /[\u1000-\u109f]/.test(text) ? 'MMK' : /[\u0e80-\u0eff]/.test(text) ? 'LAK' : /[ăơưđĐ\u1ea0-\u1ef9]/.test(text) ? 'VND' : ''
          if (script && script !== (state.brand && state.brand.currency)) m.currency = '=' + script
        }
      }
    }
    const used = new Set(Object.values(m).filter(Boolean)), ownNow = customOf(state, kind), add = []
    t.headers.forEach((h, i) => {
      if (used.has(h)) return
      const c = columnFacts(t.rows, i)
      if (!c.v.length || c.seq || ROW_NO.includes(norm(h))) return
      if (keep && !keep.includes(h)) return
      const label = h.slice(0, 40), same = ownNow.find((x) => x.label.toLowerCase() === label.toLowerCase())
      if (same) { m[same.key] = h; return }
      if (fields[kind].includes(label.toLowerCase()) || ownNow.length + add.length >= CUSTOM_MAX || add.some((a) => a.label.toLowerCase() === label.toLowerCase())) return
      add.push({ label, header: h })
    })
    let next = state
    if (add.length) {
      next = setCustom(state, kind, [...ownNow, ...add.map((a) => ({ label: a.label, type: 'text' }))])
      customOf(next, kind).slice(ownNow.length).forEach((c, j) => { m[c.key] = add[j].header })
    }
    for (const f of fieldsOf(next, kind)) m[f] = m[f] || ''
    return { state: next, mapping: m, table: t, added: add.map((a) => a.header) }
  }

  /** The currency a new workspace starts with, from the browser's language and region ("th-TH" → THB). */
  function localCurrency(tag) {
    const t = String(tag || '').toLowerCase(), region = (t.split(/[-_]/)[1] || '').toUpperCase(), lang = t.split(/[-_]/)[0]
    const byRegion = { TH: 'THB', MM: 'MMK', KH: 'KHR', LA: 'LAK', VN: 'VND', MY: 'MYR', SG: 'SGD', GB: 'GBP', AU: 'AUD', NZ: 'NZD', CA: 'CAD', JP: 'JPY', CN: 'CNY', IN: 'INR', US: 'USD',
      DE: 'EUR', FR: 'EUR', IT: 'EUR', ES: 'EUR', NL: 'EUR', BE: 'EUR', AT: 'EUR', IE: 'EUR', PT: 'EUR', FI: 'EUR', GR: 'EUR' }
    const byLang = { th: 'THB', my: 'MMK', km: 'KHR', lo: 'LAK', vi: 'VND', ms: 'MYR', ja: 'JPY', zh: 'CNY', hi: 'INR', de: 'EUR', fr: 'EUR', it: 'EUR', es: 'EUR', nl: 'EUR', pt: 'EUR', fi: 'EUR', el: 'EUR' }
    return byRegion[region] || byLang[lang] || 'USD'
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
    duplicate, setField, adjustNumbers, replaceText, pasteBlock, detectDelimiter, parseCSV, parseCells, readGrid, decodeText, shapeTable, planImport, localCurrency, guessMapping, currencyIn, savedImport, rememberImport,
    previewImport, appendImport, csv, tsv, view, searchAll, categories, brand, customOf, fieldsOf, isNum, setCustom, setTerms, setHidden,
    validateBackup, sample }
})
