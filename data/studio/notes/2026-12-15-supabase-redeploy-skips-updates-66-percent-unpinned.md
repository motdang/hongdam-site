{"title": "Supabase skips unchanged redeploys; 66% of functions we read have unpinned packages", "title_th": "Supabase ข้ามการ deploy ซ้ำเมื่อโค้ดไม่เปลี่ยน และ 66% ของฟังก์ชันที่เราอ่านไม่ได้ล็อกเวอร์ชันแพ็กเกจ", "date": "2026-12-15", "beat": "last-mile",
 "dek": "Since 14 December, redeploying an unchanged Supabase edge function through the API leaves its old packages in place, security fixes included. We read 442 public functions: 292 import at least one package without an exact version.",
 "dek_th": "ตั้งแต่ 14 ธันวาคม การ deploy edge function ของ Supabase ซ้ำผ่าน API โดยไม่แก้โค้ด จะได้แพ็กเกจชุดเดิม ไม่ได้แพตช์ความปลอดภัยใหม่มาด้วย เราอ่านฟังก์ชันสาธารณะ 442 ตัว พบ 292 ตัวที่ import แพ็กเกจโดยไม่ระบุเวอร์ชันแบบเจาะจง",
 "cards": ["vibe", "web-care", "app-test"],
 "card": {"big": "Same code, same old packages", "sub": "Supabase skips unchanged redeploys"},
 "sources": [
  {"t": "Edge Functions: Skip unchanged deploys · Changelog", "u": "https://supabase.com/changelog/edge-functions-skip-unchanged-deploys"},
  {"t": "Managing dependencies | Supabase Docs", "u": "https://supabase.com/docs/guides/functions/dependencies"},
  {"t": "Security advisories · honojs/hono", "u": "https://github.com/honojs/hono/security/advisories"},
  {"t": "app.mount() with a trailing /* can forward a path that bypasses middleware · GHSA-35wx-x9pq-979x", "u": "https://github.com/honojs/hono/security/advisories/GHSA-35wx-x9pq-979x"},
  {"t": "npm registry: hono", "u": "https://registry.npmjs.org/hono"},
  {"t": "supabase/cli at v3.6.0: functions/deploy.ts", "u": "https://github.com/supabase/cli/blob/v3.6.0/apps/cli/src/shared/functions/deploy.ts"},
  {"t": "Supabase Management API, OpenAPI description", "u": "https://api.supabase.com/api/v1-json"},
  {"t": "GitHub code search: Deno.serve in supabase/functions", "u": "https://github.com/search?q=Deno.serve+path%3Asupabase%2Ffunctions+filename%3Aindex.ts&type=code"},
  {"t": "npm registry: @supabase/supabase-js", "u": "https://registry.npmjs.org/@supabase/supabase-js"}
 ]}
---
Supabase edge functions are small server programs that sit next to the database; AI app builders write them for payments, email and AI calls. On 14 December 2026 Supabase changed what happens when one is deployed again with the same code: the deploy endpoint of its Management API sees that the source matches and stops, before it fetches any packages [1].

Until then, a redeploy was also an update. A function that imports `npm:hono@4` asks for "any version 4", and each deploy fetched the newest one. Now the function stays on the versions from its last bundle (the packed file of code and packages that runs on the server) [1].

## The same morning, Hono fixed five security flaws

Hono is a small web framework, used in edge functions to route requests. Version 4.13.27 came out on 14 December at 08:31 UTC [5], with five advisories rated medium. In one, a visitor who is not signed in can reach a route whose login check is skipped, in apps that use `app.mount()` with a path ending in `/*` [4].

Since 1 November, Hono has published 18 advisories with a fix in version 4 [3]. A function bundled on 31 October with `npm:hono@4` got 4.13.14. Every one of those fixes came later.

Supabase compares against a fingerprint of the source, `source_sha256`, that it began storing with this release. The first deploy after the release still bundles and fetches new packages [1]. The second one, with the same code, is skipped.

## 292 of 442 public functions import a package without an exact version

We took 604 public repositories from GitHub's code search on 15 December 2026, one `index.ts` under `supabase/functions` from each [8]. 442 of them import a package by address in that file, leaving out Supabase's own types-only package. The rest import from shared files or name packages in a `deno.json`, which we did not read. Code search picks its own order, so this is a sample of convenience.

```chart
{"title": "Edge functions with at least one package not pinned", "unit": "%", "lower_is_better": true,
 "rows": [["All 442 functions", 66.1], ["The 418 that import supabase-js", 66.5]],
 "note": "Second row: supabase-js itself is not pinned. One index.ts from each public repository, GitHub code search, read 15 December 2026."}
```

The most common import is `https://esm.sh/@supabase/supabase-js@2`, in 157 files. Supabase's own documentation uses the same form, `npm:@supabase/supabase-js@2` [2]. That address gave version 2.120.0 today; on 31 October it would have given 2.118.0 [9].

## Which way you deploy decides it

We read the source of the Supabase command-line tool (CLI), version 3.6.0 [6]. It has two paths:

| How it is deployed | Where it is bundled | Same code, new package version |
|---|---|---|
| `supabase functions deploy`, Docker running | on your computer or build server | compared after bundling, so a new version counts as a change |
| `supabase functions deploy --use-api` | at Supabase | skipped [1] |
| `supabase functions deploy`, Docker not running | at Supabase, after a warning | skipped [1] |
| The Management API directly | at Supabase | skipped [1] |

So one command can give two results on two computers. The Docker path reuses a download cache between runs; we did not test how soon it notices a new version. Which path Lovable and other app builders use is unknown to us. Self-hosted Supabase is not affected [1].

This table comes from the code and the changelog. We did not deploy to a live project.

## Find the loose versions

Run this in the project folder. It lists package imports that lack an exact version, in the code and in `deno.json`:

```bash
grep -rnoE "(npm:|jsr:|esm\.sh/)/?(@[^/\"'@]+/)?[^/\"'@]+(@[^/\"'?]*)?" \
  supabase/functions --include='*.ts' --include='*.json' \
  | grep -vE '@[0-9]+\.[0-9]+\.[0-9]+[^/]*$'
```

On our 604 files it printed 459 lines from 315 files. `jsr:@supabase/functions-js` in the list is the types-only package and can stay.

Then write the full version:

```ts
// before: any version 4
import { Hono } from 'npm:hono@4'

// after: this one
import { Hono } from 'npm:hono@4.13.27'
```

`npm view hono@4 version` prints the version 4 releases; the last line is the newest.

With a full version, an update is an edit to the source, so the deploy goes through, and the version in use is written in the repository.

The changelog suggests pinning too, and its example is `npm:@supabase/server@^1` [1]. The `^` means "1 or any later 1.x". Moving to it changes the source once; by the changelog's own description, later 1.x releases then wait for the next edit like any other loose version.

## Force a fresh bundle without an edit

The endpoint takes `forceBundle=true` [1][7]. The CLI had no flag for it in 3.6.0, nor in its main branch on 14 December. Directly, for a function in a single file, written from the API description and not run:

```bash
curl -X POST \
  "https://api.supabase.com/v1/projects/$PROJECT_REF/functions/deploy?slug=hello&forceBundle=true" \
  -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" \
  -F 'metadata={"entrypoint_path":"index.ts","name":"hello","verify_jwt":true}' \
  -F 'file=@index.ts'
```

`verify_jwt` is the setting that makes Supabase check a caller's sign-in token; send the value the function has now.

A nightly job that redeploys everything to pick up patches needs this parameter, or the Docker path. To see whether a deploy did anything, compare the function's version number before and after: on this endpoint it goes up only when the source changed or the bundle was forced [1].

Exact versions cover the packages you name. The packages those bring with them are also fetched at bundling, so a fix deeper down needs a forced bundle or an edit.
