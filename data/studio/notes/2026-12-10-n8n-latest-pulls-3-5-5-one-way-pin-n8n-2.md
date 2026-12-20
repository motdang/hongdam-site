{"title": "n8n's latest Docker tag now pulls 3.5.5: one way, and with no migration report", "title_th": "แท็ก latest ของ n8n บน Docker ตอนนี้ดึงรุ่น 3.5.5 แล้ว อัปเกรดข้ามเวอร์ชันหลักแบบย้อนกลับไม่ได้ และรายงานตรวจก่อนย้ายก็หายไป", "date": "2026-12-10", "beat": "automation",
 "dek": "Since 9 December, n8nio/n8n:latest and :stable are 3.5.5. An unpinned 2.x install jumps to 3.x on its next pull, cannot go back without a backup, and lands on a version that no longer shows the migration report.",
 "dek_th": "ตั้งแต่ 9 ธ.ค. แท็ก n8nio/n8n:latest และ :stable ชี้ไปที่ 3.5.5 ระบบ 2.x ที่ไม่ได้ล็อกเวอร์ชันจะกระโดดไป 3.x ทันทีที่ pull ครั้งถัดไป ย้อนกลับไม่ได้ถ้าไม่มี backup และรุ่น 3.5 ขึ้นไปไม่แสดงรายงานตรวจก่อนย้ายแล้ว",
 "cards": ["ai-automation"],
 "card": {"big": "n8n:latest is 3.x now", "sub": "Pin n8nio/n8n:2 before the next pull"},
 "sources": [
  {"t": "v3.0 Breaking changes · n8n Docs", "u": "https://docs.n8n.io/changelog/v30-breaking-changes"},
  {"t": "v3.0 Migration tool · n8n Docs", "u": "https://docs.n8n.io/changelog/v30-migration-tool"},
  {"t": "Install with Docker · n8n Docs", "u": "https://docs.n8n.io/deploy/host-n8n/install-options/install-with-docker"},
  {"t": "Update n8n · n8n Docs", "u": "https://docs.n8n.io/deploy/host-n8n/keep-n8n-running/update-n8n"},
  {"t": "Announcing n8n version 3.0 · n8n Community", "u": "https://community.n8n.io/t/announcing-n8n-version-3-0/324016"},
  {"t": "Release n8n@3.5.5 · n8n-io/n8n", "u": "https://github.com/n8n-io/n8n/releases/tag/n8n%403.5.5"},
  {"t": "Release n8n@2.50.8 · n8n-io/n8n", "u": "https://github.com/n8n-io/n8n/releases/tag/n8n%402.50.8"},
  {"t": "n8nio/n8n tags · Docker Hub", "u": "https://hub.docker.com/r/n8nio/n8n/tags"}
 ]}
---
A Docker tag is the name after the colon in an image like `n8nio/n8n:latest`. A version tag such as `2.50.8` names one build; `latest` and `stable` are moving names that n8n points at whichever build it calls current. On 9 December 2026 n8n released 3.5.5 [6] and pushed both moving names to that build [8]. n8n's Docker page lists the current `stable` as 3.5.5 [3], and n8n counts 3.x as stable from 3.4.1, released 26 November [1].

A self-hosted n8n whose Compose file says `image: n8nio/n8n` with no tag, or `:latest`, or `:stable`, runs 2.x until its next pull. Then it starts 3.5.5. Three facts make that pull different from a routine update:

- n8n calls the move to 3.x one way, with no going back to 2.x afterwards [5].
- Pointing the tag back at an older version does not reverse the database migrations the update ran [4]; n8n's advice for 3.x is a full backup first [5].
- The migration report, the screen that lists which of your workflows 3.0 breaks, shows on 2.x and stops showing from 3.5.0 [2]. An instance that jumps from 2.x straight to 3.5.5 never shows it.

## The tags, read on 10 December 2026

We read each tag from Docker Hub's public tag list on 10 December 2026 and compared the image digests, the fingerprint that tells two builds apart.

| Tag | Same build as | Last pushed (UTC) |
|---|---|---|
| `latest` | 3.5.5 | 9 Dec 08:36 |
| `stable` | 3.5.5 | 9 Dec 08:36 |
| `beta`, `next` | 3.6.0 | 8 Dec 10:28 |
| `2` | 2.50.8 | 7 Dec 08:33 |
| `3` | no such tag | |

The companion `n8nio/runners` image, which runs Code node tasks in external mode and has to match the n8n version [4], follows the same pattern: its `latest` and `stable` are 3.5.5 and its `2` is 2.50.8 [8]. Upgrade one and not the other and the versions no longer match.

The 2.x line still gets fixes: 2.50.8 shipped on 7 December with a permission fix in project deletion [7]. Pinning to `2` gets those fixes and stays off 3.x.

## A blind pull stops some workflows on first start

The breaking-changes page lists what 3.0 changes and what to do for each [1]. The items that stop a working instance on its first start:

| Change in 3.0 | What happens on first start |
|---|---|
| Legacy nodes removed: Function, Function Item, Item Lists, Cron, Interval, Read PDF, the legacy OpenAI node and others | A published workflow that uses one does not activate, so its trigger stops firing |
| Slack API credential needs a signing secret | Workflows with a Slack Trigger do not activate and stop receiving events |
| Unverified community nodes off by default | Installed ones stop loading |
| Code node task timeout cut from 300 to 60 seconds | Code tasks that take longer than a minute fail |
| Compression node limit cut from 2 GiB to 256 MiB, and from 5,000 to 1,000 zip entries | Larger archives fail |
| Content Security Policy enforced | Scripts a proxy or CDN injects into the editor are blocked |
| The `binaryData` folder in n8n's data folder renamed `storage` | If both folders exist, n8n stops with an error |

Each has a setting or a node to swap in, listed with it on the same page [1]. The setting changes can go into the Compose file before the upgrade; the node swaps and the Slack secret are done in the editor, before the upgrade [1].

Self-hosted n8n also has to run on Docker from 3.0; the npm package no longer runs [1]. An install started with `npx n8n` stays on its version until someone moves it to Docker.

## Pin to 2 today, upgrade on a day you choose

In the Compose file, for every n8n service (main, workers, webhook processors) and the runners image if you use one:

```yaml
services:
  n8n:
    image: n8nio/n8n:2        # was n8nio/n8n or n8nio/n8n:latest
  n8n-runners:
    image: n8nio/runners:2
```

Then `docker compose pull && docker compose up -d`. On a 2.x instance this moves you to 2.50.8 at most. A tool that pulls images on a timer follows the tag the container started with, so the pin covers it too.

To check what a running container is on:

```bash
docker exec <container> n8n --version
```

If it already says 3.5.5 and you did not plan it, the migration report is gone from that instance [2]. The breaking-changes page [1] is then the checklist, and the backup from before the pull is the only way back to 2.x [4].

## The upgrade, in order

1. On 2.x, open **Settings > Migration Report** [2]. Sort by most runs; fix or migrate those first. Some issues have a **Migrate** button that rewrites the node and saves it as a new workflow version.
2. Take a full backup: the database and the encryption key [4].
3. Note the newest row of the `migrations` table, so a rollback knows where to stop [4].
4. Change the tag on every n8n and runners service to the same exact version, for example `3.5.5`, rather than `latest` [4].
5. Start, then open each workflow with a trigger and confirm it shows as active.

A rollback after step 4 means restoring the step 2 backup [4][5].
