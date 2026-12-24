{"title": "n8n's stopgap for yesterday's flaws turns Execute Command back on if pasted as written", "title_th": "วิธีแก้ชั่วคราวของ n8n สำหรับช่องโหว่ล่าสุด ถ้าใส่ตามตัวอักษรจะเปิด Execute Command กลับมา", "date": "2026-12-24", "beat": "automation",
 "dek": "n8n fixed seven flaws on 23 December in 1.123.112, 2.50.19 and 3.7.5. If you block nodes instead of updating, NODES_EXCLUDE replaces the default block list, and Docker's n8n:1 tag is still a March build.",
 "dek_th": "n8n แก้ช่องโหว่ 7 รายการเมื่อ 23 ธ.ค. ในรุ่น 1.123.112, 2.50.19 และ 3.7.5 ถ้าเลือกบล็อก node แทนการอัปเดต ค่า NODES_EXCLUDE จะไปแทนที่รายการบล็อกเดิมทั้งชุด ส่วนแท็ก n8n:1 บน Docker ยังเป็นรุ่นเดือนมีนาคม",
 "cards": ["ai-automation", "bots"],
 "card": {"big": "n8n: the block list that unblocks", "sub": "Seven flaws fixed 23 December, and one setting"},
 "sources": [
  {"t": "Security update — 23 December 2026 · n8n Community", "u": "https://community.n8n.io/t/security-update-23-december-2026/339735"},
  {"t": "Onfleet Node Allows Members to Execute Code in the Main Process · GHSA-74cg-w924-5fhq", "u": "https://github.com/n8n-io/n8n/security/advisories/GHSA-74cg-w924-5fhq"},
  {"t": "Block specific nodes · n8n Docs", "u": "https://docs.n8n.io/deploy/host-n8n/configure-n8n/security/block-specific-nodes"},
  {"t": "n8n 2.50.19: nodes.config.ts", "u": "https://github.com/n8n-io/n8n/blob/n8n%402.50.19/packages/%40n8n/config/src/configs/nodes.config.ts"},
  {"t": "Security Advisories · n8n-io/n8n", "u": "https://github.com/n8n-io/n8n/security/advisories"},
  {"t": "Code Node HTTP Request Agent Options Allow Members to Execute Code on the Host · GHSA-2mww-g3mx-q2gq", "u": "https://github.com/n8n-io/n8n/security/advisories/GHSA-2mww-g3mx-q2gq"},
  {"t": "Edit Image Node Color Parameters Allow Members to Execute Code on the Host · GHSA-grmv-q83v-hvpr", "u": "https://github.com/n8n-io/n8n/security/advisories/GHSA-grmv-q83v-hvpr"},
  {"t": "Binary Data in Expressions Exposes Main-Process Memory · GHSA-35pc-7m6h-6c56", "u": "https://github.com/n8n-io/n8n/security/advisories/GHSA-35pc-7m6h-6c56"},
  {"t": "SQL Injection via Query Values in the MySQL Node When NO_BACKSLASH_ESCAPES Is Enabled · GHSA-w8hp-vwfm-fppx", "u": "https://github.com/n8n-io/n8n/security/advisories/GHSA-w8hp-vwfm-fppx"},
  {"t": "External Secrets Project Restrictions Not Enforced When Testing or Connecting Credentials · GHSA-73vr-6rfj-jg48", "u": "https://github.com/n8n-io/n8n/security/advisories/GHSA-73vr-6rfj-jg48"},
  {"t": "Disabling Community Packages Does Not Stop Their Installation or Loading · GHSA-p92p-r46p-g8gw", "u": "https://github.com/n8n-io/n8n/security/advisories/GHSA-p92p-r46p-g8gw"},
  {"t": "n8n 2.50.19: community-packages.module.ts", "u": "https://github.com/n8n-io/n8n/blob/n8n%402.50.19/packages/cli/src/modules/community-packages/community-packages.module.ts"},
  {"t": "n8nio/n8n tags · Docker Hub", "u": "https://hub.docker.com/r/n8nio/n8n/tags"},
  {"t": "n8n · npm", "u": "https://www.npmjs.com/package/n8n?activeTab=versions"},
  {"t": "Today we're releasing n8n version 3.0.0 BETA · n8n Blog", "u": "https://blog.n8n.io/introducing-n8n-v3/"},
  {"t": "Update n8n · n8n Docs", "u": "https://docs.n8n.io/deploy/host-n8n/keep-n8n-running/update-n8n"}
 ]}
---
n8n, the workflow automation tool, published seven security advisories on 23 December 2026, five of them rated high. The fixes are in 1.123.112, 2.50.19, 3.7.5 and the beta 3.8.1. n8n's own cloud is patched; a self-hosted n8n needs the update [1].

For anyone who cannot update today, the Onfleet advisory offers a stopgap: add two nodes (the building blocks of a workflow) to `NODES_EXCLUDE`, the setting that lists nodes n8n does not load [2]. On n8n 2.x and 3.x, setting that variable for the first time replaces a default list that blocks Execute Command, the node that runs shell commands on your server [3][4]. Paste in only the two names and Execute Command loads again.

## Two names in, Execute Command out

We ran n8n's published configuration package, the code that reads this setting, on 24 December 2026, with the versions that belong to each release.

| `NODES_EXCLUDE` | n8n 1.123.112 | n8n 2.50.19 | n8n 3.7.5 |
|---|---|---|---|
| not set | loads | blocked | blocked |
| `["n8n-nodes-base.onfleet", "n8n-nodes-base.notion"]` | loads | **loads** | **loads** |
| `n8n-nodes-base.onfleet,n8n-nodes-base.notion` | loads | **loads** | **loads** |
| all four names, as JSON | blocked | blocked | blocked |

Each cell is the state of Execute Command. In the third row the value is a plain comma list instead of a JSON array. n8n reads it as an empty list, so Onfleet and Notion load too, and the configuration code printed no error [4]. On 1.x nothing is blocked by default, so there the setting only adds.

n8n's documentation page states that the variable replaces the default [3]. The advisories do not. We read all 261 on n8n's GitHub page on 24 December: 73 published since 2.0 came out on 8 December 2025 suggest `NODES_EXCLUDE`, and none of the 73 names the two nodes blocked by default [5].

The full list, the two defaults plus the two new blocks, for a Compose file:

```yaml
services:
  n8n:
    environment:
      NODES_EXCLUDE: '["n8n-nodes-base.executeCommand","n8n-nodes-base.localFileTrigger","n8n-nodes-base.onfleet","n8n-nodes-base.notion"]'
```

To see what a running container has:

```bash
docker exec <container> printenv NODES_EXCLUDE
```

No output means the default applies. A list without `executeCommand` on 2.x or 3.x means that anyone who can edit workflows can run shell commands. If you followed an earlier n8n advisory this year, that line may already be in your file.

## What the seven flaws need

Four of the five high ones need a login that can create and run workflows. The fifth needs an owner or admin.

| Flaw | Who can use it | What they get | Stopgap besides limiting access |
|---|---|---|---|
| Onfleet node [2] | Member | Code on the server, the encryption key | Block Onfleet and Notion |
| Code node, HTTP options [6] | Member | Code on the server | Block the Code node |
| Edit Image 1 and 1.1 (n8n 1.x and 2.x) [7] | Member | Files and code on the server | Block Edit Image |
| Binary data in expressions [8] | Member | Memory: the encryption key, other users' credentials | None listed |
| Community packages [11] | Owner or admin | Code from any npm package, though packages were switched off | Two settings, in the advisory |
| MySQL node [9] | Anyone whose input reaches the query | Your database | Remove `NO_BACKSLASH_ESCAPES` from the server's `sql_mode` |
| External secrets [10] | Member who edits credentials | Another project's secrets | Share only secrets every member may read |

The encryption key is what n8n uses to lock the passwords and tokens you have saved in it. With it, a member can sign in as the instance owner [8].

If you are the only person with a login, the MySQL row is the one an outsider can reach, through a webhook that feeds a query. It needs a MySQL or MariaDB server running with `NO_BACKSLASH_ESCAPES` [9]. This query shows whether yours does:

```sql
SELECT @@GLOBAL.sql_mode;
```

n8n says of its stopgaps that they "do not fully remediate the risk" [2]. The memory flaw has no node to block, so the update is the fix.

## Three names that still give you an unpatched n8n

We read Docker Hub and npm on 24 December 2026 [13][14].

| What you ask for | What you get | Fixed |
|---|---|---|
| Docker `n8nio/n8n:latest`, `:stable` | 3.7.5 | yes |
| Docker `n8nio/n8n:2` | 2.50.19 | yes |
| Docker `n8nio/n8n:1` | 1.123.27, pushed 25 March 2026 | **no** |
| Docker `n8nio/n8n:3.6.8` | 3.6.8, 18 December | **no** |
| npm `n8n@latest` | 2.50.19 | yes |
| npm `n8n@stable` | 2.49.9, 30 November | **no** |

The `1` tag stopped moving in March while 1.x releases went on to 1.123.112. Pulling it again changes nothing. On 1.x, write the full number:

```yaml
image: n8nio/n8n:1.123.112
```

Support for 1.x ends on 31 December 2026, a week from today, and the way to 3.x goes through 2.x [15].

`latest` moves a 2.x install to 3.x, which has no way back without a backup [15][16]. Stay on `n8nio/n8n:2` until you have planned that move. Whichever tag you choose, n8n asks for the same version on every main, worker and webhook process [16].

## The update can stop workflows that use community nodes

`N8N_COMMUNITY_PACKAGES_ENABLED=false` is meant to switch off community packages, the add-on nodes other people publish. Until this release it did not: packages already on disk still loaded after a restart [11]. An instance can have had the switch off for months while its workflows used those nodes.

From this release the switch works. n8n skips the packages at startup and logs a warning that workflows using them will fail, with the package names [12]. Before you update, check the setting:

```bash
docker exec <container> printenv N8N_COMMUNITY_PACKAGES_ENABLED
```

If it says `false`, list what is installed, and decide which packages you want:

```bash
docker exec <container> ls /home/node/.n8n/nodes/node_modules
```

After the update, the log names the ones it skipped:

```bash
docker logs <container> 2>&1 | grep "Community packages are not loaded"
```

## The order

1. Back up the database and the encryption key.
2. Set the image to `2.50.19`, `3.7.5` or `1.123.112`, on every n8n and runners service, then `docker compose pull && docker compose up -d`.
3. Run `docker exec <container> n8n --version`.
4. Read `NODES_EXCLUDE`. Put `executeCommand` and `localFileTrigger` back if they are missing and no workflow of yours needs them.
