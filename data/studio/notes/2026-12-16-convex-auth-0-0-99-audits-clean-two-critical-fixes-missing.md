{"title": "Convex Auth: npm audit passes 0.0.99, but 0.0.100 fixes two more critical takeovers", "title_th": "Convex Auth: npm audit บอกว่า 0.0.99 ไม่มีช่องโหว่ แต่ 0.0.100 ยังแก้ช่องโหว่ยึดบัญชีระดับวิกฤตอีกสองรายการ", "date": "2026-12-16", "beat": "security",
 "dek": "Convex Auth v1 shipped eight advisories in two weeks. Three fixed in 0.0.100 are missing from GitHub's advisory database, so npm audit reports 0.0.99 clean. 80% of last week's downloads were older than 0.0.100.", "dek_th": "Convex Auth v1 ออกประกาศช่องโหว่แปดรายการในสองสัปดาห์ สามรายการที่แก้ใน 0.0.100 ยังไม่อยู่ในฐานข้อมูลช่องโหว่ของ GitHub ทำให้ npm audit รายงานว่า 0.0.99 ปลอดภัย ยอดดาวน์โหลดสัปดาห์ที่แล้ว 80% ยังเป็นรุ่นที่เก่ากว่า 0.0.100",
 "cards": ["vibe", "app-test", "sec-hacked"],
 "sources": [
  {"t": "Convex Auth v1: Password brute force bypassing the sign-in rate limit · GHSA-8294-qrgq-r2pw", "u": "https://github.com/advisories/GHSA-8294-qrgq-r2pw"},
  {"t": "Convex Auth v1: Account takeover with phone sign-in · GHSA-v5f6-vr9p-5pr6", "u": "https://github.com/advisories/GHSA-v5f6-vr9p-5pr6"},
  {"t": "Convex-dev/auth: Account takeover via verification-code brute force · GHSA-hmvv-g278-4x95", "u": "https://github.com/advisories/GHSA-hmvv-g278-4x95"},
  {"t": "convex-dev/auth: Unauthorized cross-table document modification via caller-controlled IDs · GHSA-579h-4cfp-fh53", "u": "https://github.com/advisories/GHSA-579h-4cfp-fh53"},
  {"t": "Convex Auth: Sign-in rate limiting bypass allows verification code brute force · GHSA-c3rg-jwq9-3233", "u": "https://github.com/advisories/GHSA-c3rg-jwq9-3233"},
  {"t": "Convex Auth v1: Account takeover through verification codes (incomplete fix for GHSA-hmvv-g278-4x95)", "u": "https://github.com/convex/convex-auth/security/advisories/GHSA-jrf4-9rqv-jq54"},
  {"t": "Convex Auth v1: Account takeover through Password email codes when profile changes the email", "u": "https://github.com/convex/convex-auth/security/advisories/GHSA-2rvq-qw9x-f762"},
  {"t": "Convex Auth v1: Unauthorized modification of user fields set by profile in the Password provider", "u": "https://github.com/convex/convex-auth/security/advisories/GHSA-m367-7cq4-92jj"},
  {"t": "convex-auth CHANGELOG.md (v1 branch)", "u": "https://github.com/convex/convex-auth/blob/v1/CHANGELOG.md"},
  {"t": "@convex-dev/auth - npm", "u": "https://www.npmjs.com/package/@convex-dev/auth"},
  {"t": "convex/chef: template/package.json", "u": "https://github.com/convex/chef/blob/main/template/package.json"},
  {"t": "convex/template-react-vite-convexauth: package.json", "u": "https://github.com/convex/template-react-vite-convexauth/blob/main/package.json"},
  {"t": "node-semver README: Caret Ranges", "u": "https://github.com/npm/node-semver#caret-ranges-123-025-004"}
 ],
 "card": {"big": "Convex Auth: audit says clean, it isn't", "sub": "0.0.100 fixes two critical takeovers npm audit does not list"}}
---
Convex Auth is the sign-in library for apps built on Convex, a hosted backend; the starter template of Chef, Convex's own app builder, uses it [11]. Between 2 and 14 December its v1 line, the npm package `@convex-dev/auth` at versions 0.0.x, published eight security advisories. Five are critical; most end in account takeover, an attacker signed in as one of your users [1][2][3][6][7].

Three of the eight, published on 9 December and fixed in 0.0.100, sit on the project's own security page [6][7][8]. On 16 December none of the three answered in GitHub's global advisory database, the list `npm audit` reports from. We installed 0.0.99 on Node.js 24.7.0 with npm 11.5.1 and ran `npm audit`: it printed `found 0 vulnerabilities`. On 0.0.80 the same command listed five advisories, all from the global database.

## The two critical ones npm audit misses

- **GHSA-jrf4-9rqv-jq54**, critical, CVSS 9.3 (CVSS is the 0 to 10 severity score). The fix for verification-code brute force in 0.0.98 is incomplete: on 0.0.98 and 0.0.99 an attacker can still guess the emailed or texted code and sign in as the user [6]. It applies to apps that use codes in any form: one-time-code sign-in, or the `verify` (confirm your email) or `reset` (forgot password) options of the `Password` provider. Convex cloud has no server-side fix for this one; the update is the only protection [6].
- **GHSA-2rvq-qw9x-f762**, critical, CVSS 9.3. The failed-attempt limit on `Password` email codes can be bypassed when the app's `profile` function changes the email, for example by trimming or lowercasing it [7].

The third, GHSA-m367-7cq4-92jj, is medium: someone who knows a user's email can overwrite the fields that the app's `Password` `profile` function returns [8]. Details and proofs of concept for all three are withheld until 30 days after publication, around 8 January 2027 [6][7].

## The full list, by the version that fixes it

| Advisory | Severity | What an attacker gets | Fixed in |
| --- | --- | --- | --- |
| GHSA-c3rg-jwq9-3233 | high | unlimited guesses at email or SMS codes | 0.0.95 [5] |
| GHSA-579h-4cfp-fh53 | high | delete or change any document whose ID they have | 0.0.96 [4] |
| GHSA-hmvv-g278-4x95 | critical | sign in as a user by guessing codes | 0.0.98 [3] |
| GHSA-8294-qrgq-r2pw | critical | unlimited password guesses, even on a locked account | 0.0.99 [1] |
| GHSA-v5f6-vr9p-5pr6 | critical | sign in as any user of phone sign-in | 0.0.99 [2] |
| GHSA-jrf4-9rqv-jq54 | critical | code guessing still works on 0.0.98 and 0.0.99 | 0.0.100 [6] |
| GHSA-2rvq-qw9x-f762 | critical | code guessing through a `profile` that edits the email | 0.0.100 [7] |
| GHSA-m367-7cq4-92jj | medium | overwrite some fields of another user | 0.0.100 [8] |

Convex patched the phone sign-in flaw on its cloud servers on 1 and 2 December, without a redeploy; it calls that fix best-effort, and self-hosted and local deployments do not get it [2]. The password flaw runs in the app's own code, so cloud, self-hosted and local are all exposed until the package moves [1]. Version 2 of Convex Auth is listed as not affected by any of the 0.0.99 and 0.0.100 advisories [1][2][6][7][8].

## Who is still on an old version

npm's count of `@convex-dev/auth` downloads for the last week, read 16 December 2026, is 638,360 [10]:

```chart
{"title": "@convex-dev/auth downloads by version, last week", "unit": "%", "rows": [["older than 0.0.95", 25.5], ["0.0.95", 21.1], ["0.0.96", 12.8], ["0.0.100", 11.6], ["0.0.98", 11.6], ["0.0.99", 9.0], ["2.x", 8.4]], "note": "npm download counts by version, read 16 December 2026. 0.0.100 was published 9 December."}
```

80% of last week's downloads were a v1 version below 0.0.100. The single most downloaded version was 0.0.95, released in August, which predates seven of the eight fixes.

## The templates pin an exact version without saying so

A caret range like `^1.4.0` in `package.json` accepts newer minor and patch releases. On a `0.0.x` version it accepts nothing newer: `^0.0.80` means 0.0.80 and only 0.0.80 [13]. Convex Auth has never left 0.0.x on v1, so a caret there freezes the app on the version it started with.

The starter that Chef builds on asks for `"@convex-dev/auth": "^0.0.80"` and signs users in with `Password` and `Anonymous` [11]. Convex's React and Vite template asks for `^0.0.81` with `Password` [12]. We put `^0.0.80` in a fresh `package.json` on 16 December, ran `npm install`, then `npm update`: both left 0.0.80 in place, and `npm outdated` reported 0.0.80 as the wanted version. A `Password` app on 0.0.80 is open to the password brute force and the cross-table edit at least, the two whose fix versions it predates and whose conditions it meets [1][4].

`npm audit` on that install offers `npm audit fix --force`, which installs 2.1.0, a major version with its own upgrade steps. The v1 fix sits under the npm tag `v1-latest` [10].

## What to do

1. See what you run: `npm ls @convex-dev/auth`. Anything on 0.0.x below 0.0.100 needs the update, whatever `npm audit` prints.
2. Install the v1 fix:

```sh
npm install @convex-dev/auth@0.0.100
npx convex deploy
```

The library runs inside your Convex deployment, so the fix starts working only once the backend is deployed again; a frontend redeploy alone leaves it on the old code [1]. npm saves the line as `^0.0.100`, which again matches one version, so the next v1 fix needs the same command.

3. Read the 0.0.100 changelog before deploying. One change: when a new sign-in method is linked to an existing user, its `profile` fields are no longer written to that user in some cases; an app that relies on them needs a mutation after sign-in [9].
4. Look for guessing. The advisories name the trace: a spike of calls to the `auth:signIn` action and of failed sign-ins in your deployment's function call volume [1][3].
