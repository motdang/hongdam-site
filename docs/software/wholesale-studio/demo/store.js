/* Where the workspace is kept in this browser: IndexedDB, or localStorage where IndexedDB cannot open (some browsers
   on file:// pages, some private windows). Each save carries a revision number; a save made on an older revision than
   the stored one (another tab saved meanwhile) is refused with e.conflict, and the app reads the stored one again.
   A workspace kept in localStorage by an earlier version is moved into IndexedDB the first time this opens.
   Each copy of the app has its own database, named after its folder: browsers give every file:// page one storage,
   and every page of one web address one storage, so two copies (two client businesses) would otherwise share. */
(function (root, factory) {
  const api = factory()
  if (typeof module === 'object' && module.exports) module.exports = api
  else root.StudioStore = api
})(globalThis, () => {
  'use strict'
  const NAME = 'wholesale-studio', TABLE = 'kv', KEY = 'journal'
  const OLD = 'wholesale-studio-local-v1', OLD_REV = 'wholesale-studio-rev'

  /** 'wholesale-studio' + the folder of the page, e.g. 'wholesale-studio:/Users/me/Shop A/'. */
  const nameFor = (loc) => NAME + (loc && loc.pathname ? ':' + decodeURIComponent(loc.pathname.replace(/[^/]*$/, '')) : '')

  const conflict = () => Object.assign(Error('Another tab changed the workspace'), { conflict: true })
  const req = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) })

  function openDb(idb, name) {
    return new Promise((ok, no) => {
      let r
      try { r = idb.open(name, 1) } catch (e) { return no(e) }
      r.onupgradeneeded = () => r.result.createObjectStore(TABLE)
      r.onsuccess = () => ok(r.result)
      r.onerror = () => no(r.error)
      r.onblocked = () => no(Error('The workspace is open in an older tab'))
    })
  }

  /** IndexedDB: {kind, load, save, size}. */
  function indexed(db) {
    const tx = (mode, fn) => new Promise((ok, no) => {
      const t = db.transaction(TABLE, mode), s = t.objectStore(TABLE)
      let out
      Promise.resolve(fn(s)).then((v) => { out = v }, (e) => { try { t.abort() } catch { /* already over */ } no(e) })
      t.oncomplete = () => ok(out)
      t.onerror = () => no(t.error)
      t.onabort = () => no(t.error || conflict())
    })
    return {
      kind: 'indexeddb',
      async load() { const v = await tx('readonly', (s) => req(s.get(KEY))); return v ? { journal: v.journal, rev: v.rev } : { journal: null, rev: 0 } },
      /** Save on top of revision rev; gives the new revision. The check and the write are one transaction. */
      save(journal, rev) {
        let wrong = false
        return tx('readwrite', async (s) => {
          const cur = await req(s.get(KEY))
          if ((cur ? cur.rev : 0) !== rev) { wrong = true; throw conflict() }
          s.put({ rev: rev + 1, journal, at: new Date().toISOString() }, KEY)
          return rev + 1
        }).catch((e) => { throw wrong ? conflict() : e })
      },
    }
  }

  /** localStorage: the same calls, the journal as JSON text. The copy at the root of an address uses the key earlier
      versions used; a copy in a folder adds the folder, and takes over an earlier version's workspace the first time. */
  function local(ls, name = NAME) {
    const key = name === NAME ? OLD : OLD + name.slice(NAME.length), revKey = key === OLD ? OLD_REV : key + ':rev'
    if (key !== OLD && ls.getItem(key) == null && ls.getItem(OLD) != null) {
      try { ls.setItem(key, ls.getItem(OLD)); ls.setItem(revKey, '1'); ls.removeItem(OLD); ls.removeItem(OLD_REV) } catch { /* full: read the old key below */ }
    }
    const k = ls.getItem(key) == null && ls.getItem(OLD) != null ? OLD : key, rk = k === OLD ? OLD_REV : revKey
    return {
      kind: 'localstorage',
      async load() {
        const raw = ls.getItem(k)
        return { journal: raw ? JSON.parse(raw) : null, rev: Number(ls.getItem(rk)) || (raw ? 1 : 0) }
      },
      async save(journal, rev) {
        const cur = Number(ls.getItem(rk)) || (ls.getItem(k) ? 1 : 0)
        if (cur !== rev) throw conflict()
        ls.setItem(k, JSON.stringify(journal))   // a full browser throws here: nothing is written
        ls.setItem(rk, String(rev + 1))
        return rev + 1
      },
    }
  }

  /** The store to use, with any earlier localStorage workspace moved in. env: {indexedDB, localStorage} for tests. */
  async function open(env = {}) {
    const idb = 'indexedDB' in env ? env.indexedDB : globalThis.indexedDB
    const ls = 'localStorage' in env ? env.localStorage : globalThis.localStorage
    if (idb) {
      try {
        const s = indexed(await openDb(idb, env.name || nameFor(globalThis.location)))
        const cur = await s.load()
        let old = null
        try { old = ls && ls.getItem(OLD) } catch { /* no localStorage: nothing to move */ }
        if (!cur.journal && old) {
          await s.save(JSON.parse(old), 0)
          try { ls.removeItem(OLD); ls.removeItem(OLD_REV) } catch { /* moved; the old copy can stay */ }
          s.moved = true
        }
        return s
      } catch { /* fall through to localStorage */ }
    }
    if (ls) return local(ls, env.name || nameFor(globalThis.location))
    throw Error('This browser cannot save data for this page')
  }

  return { open, indexed, local, nameFor, OLD }
})
