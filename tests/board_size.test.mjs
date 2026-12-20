// hongdam.net/tasks with more open tasks than one D1 query takes parameters (100), and no unfilled {p:…} price on a page.
//   node tests/board_size.test.mjs
import { DatabaseSync } from 'node:sqlite'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert'
import { answersFor } from '../functions/_tasks.js'
import { onRequest } from '../functions/tasks/[[path]].js'
import { onRequest as api } from '../functions/api/tasks/[[path]].js'

const root = new URL('../', import.meta.url)
const raw = new DatabaseSync(':memory:')
raw.exec(readFileSync(new URL('migrations/0001_tasks.sql', root), 'utf8'))
raw.exec(readFileSync(new URL('data/tasks/seed.sql', root), 'utf8'))
const D1_MAX = 100
const stmt = (sql, args = []) => ({
  bind: (...a) => { if (a.length > D1_MAX) throw new Error('D1_ERROR: too many SQL variables'); return stmt(sql, a) },
  all: async () => ({ results: raw.prepare(sql).all(...args) }),
  first: async () => raw.prepare(sql).get(...args) ?? null,
  run: async () => { const r = raw.prepare(sql).run(...args); return { meta: { last_row_id: Number(r.lastInsertRowid), changes: r.changes } } },
})
const env = { TASKS: { prepare: (sql) => stmt(sql) } }
const ctx = (path, n) => ({ request: new Request('https://hongdam.net' + path), env, params: { path: path.split('/').filter(Boolean).slice(n) }, next: () => new Response('next'), waitUntil() {} })

const one = raw.prepare("SELECT * FROM task WHERE state = 'open' LIMIT 1").get()
const cols = Object.keys(one).filter((k) => k !== 'id')
const put = raw.prepare(`INSERT INTO task (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`)
for (let i = 0; i < 180; i++) put.run(...cols.map((k) => k === 'title' ? `Extra ${i}` : k === 'token' || k === 'key' ? `t${i}` : k === 'ends_at' ? null : one[k]))
const open = raw.prepare("SELECT id FROM task WHERE state = 'open' ORDER BY id").all().map((r) => r.id)
assert.ok(open.length > D1_MAX)

const last = open.at(-1)
raw.prepare("INSERT INTO answer (task_id, name, contact, kind, created_at) VALUES (?, 'Nok', 'x', 'take', '2026-12-12T00:00:00Z')").run(last)
const by = await answersFor(env.TASKS, open)
assert.equal(by[last].at(-1).name, 'Nok', 'the answer on the last of many tasks is found')
assert.deepEqual(await answersFor(env.TASKS, []), {})

const board = await onRequest(ctx('/tasks', 1))
assert.equal(board.status, 200)
assert.match(await board.text(), /Extra 179/)
const list = await api(ctx('/api/tasks', 2))
assert.equal(list.status, 200)

const priced = [...readFileSync(new URL('data/arrange.json', root), 'utf8').matchAll(/\{p:([\w-]+)\}/g)].map((m) => m[0])
const left = []
const walk = (dir) => { for (const f of readdirSync(dir, { withFileTypes: true })) {
  if (f.isDirectory()) walk(join(dir, f.name))
  else if (/\.(html|txt)$/.test(f.name) && priced.some((p) => readFileSync(join(dir, f.name), 'utf8').includes(p))) left.push(join(dir, f.name))
} }
walk(fileURLToPath(new URL('docs/', root)))
assert.deepEqual(left, [], 'pages showing an unfilled price')
console.log(`board_size: ok, ${open.length} open tasks`)
