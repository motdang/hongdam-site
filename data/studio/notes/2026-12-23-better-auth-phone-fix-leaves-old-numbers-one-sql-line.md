{"title": "Better Auth's phone sign-in fix leaves old numbers in place: 1.7.16 needs one line of SQL", "title_th": "Better Auth แก้ช่องโหว่ล็อกอินด้วยเบอร์โทรแล้ว แต่เบอร์เก่ายังค้างอยู่: 1.7.16 ต้องรัน SQL เพิ่มหนึ่งคำสั่ง", "date": "2026-12-23", "beat": "security",
 "dek": "An unverified phone number could pull its owner into someone else's account. Better Auth 1.7.16 stops new ones; numbers saved earlier need clearing by hand. 43% of last week's downloads were older than the fix.", "dek_th": "เบอร์โทรที่ยังไม่ยืนยันอาจพาเจ้าของเบอร์เข้าไปอยู่ในบัญชีของคนอื่น Better Auth 1.7.16 กันเบอร์ใหม่แล้ว แต่เบอร์ที่บันทึกไว้ก่อนหน้าต้องล้างเอง ยอดดาวน์โหลดสัปดาห์ที่แล้ว 43% ยังเป็นรุ่นก่อนแก้",
 "cards": ["vibe", "app-test", "sec-hacked"],
 "sources": [
  {"t": "better-auth: Phone numbers can be claimed before they are verified · GHSA-q747-mqgr-4gh7", "u": "https://github.com/advisories/GHSA-q747-mqgr-4gh7"},
  {"t": "Release v1.7.16 · better-auth/better-auth", "u": "https://github.com/better-auth/better-auth/releases/tag/v1.7.16"},
  {"t": "better-auth 1.7.16: plugins/phone-number/routes.ts", "u": "https://github.com/better-auth/better-auth/blob/v1.7.16/packages/better-auth/src/plugins/phone-number/routes.ts"},
  {"t": "Security Advisories · better-auth/better-auth", "u": "https://github.com/better-auth/better-auth/security/advisories"},
  {"t": "better-auth: Admin roles with user:update can change another user's phone number · GHSA-g95c-wqvr-8c3j", "u": "https://github.com/better-auth/better-auth/security/advisories/GHSA-g95c-wqvr-8c3j"},
  {"t": "Release v1.6.35 · better-auth/better-auth", "u": "https://github.com/better-auth/better-auth/releases/tag/v1.6.35"},
  {"t": "better-auth - npm", "u": "https://www.npmjs.com/package/better-auth"},
  {"t": "Release v1.8.0-beta.5 · better-auth/better-auth", "u": "https://github.com/better-auth/better-auth/releases/tag/v1.8.0-beta.5"}
 ],
 "card": {"big": "Update, then clear old numbers", "sub": "Better Auth 1.7.16 needs one line of SQL"}}
---
Better Auth is a sign-in library for TypeScript apps, downloaded 21.5 million times from npm last week [7]. Its phone number plugin signs people in with a one-time code sent by SMS. Until version 1.7.16, a sign-up request could put any phone number on a new account before anyone proved they owned it [1].

Phone sign-in then looked up the account by number. When the number's owner arrived, typed the correct code from their own phone and signed in, they landed in the account that had claimed the number first. Whoever made that account can read what the owner enters there. The attacker does not get into an account the owner already had [1].

The flaw is CVE-2026-141323 (a CVE is a public ID for one flaw), rated high, 8.1 out of 10. It applies to apps that use the phone number plugin, from 0.4.12-beta.7 up to 1.7.15 [1].

## The update stops new claims and leaves the old ones

Version 1.7.16 rejects a `phoneNumber` sent with a sign-up or sign-in request, and drops an unverified number that comes from a social profile [1][2]. We sent a sign-up with a phone number to 1.7.31, the newest release, on 23 December 2026. It answered `PHONE_NUMBER_CANNOT_BE_SET`.

Numbers saved before the update are a separate job. In the 1.7.16 source, code verification still finds the account by number alone, marks the number verified and opens a session [3]. The same lookup is in 1.7.31. An account that claimed a number in October still receives its owner in December, on a fully updated app.

The advisory gives the cleanup as a workaround and asks 1.7.16 users to run it [1]. The 1.7.16 release notes do not mention it [2]. The beta line, from 1.8.0-beta.5, also asks for proof of account ownership before it verifies a waiting number [1][8].

## Count first, then clear

This counts the accounts with a number nobody has verified:

```sql
SELECT count(*) AS unverified FROM "user"
WHERE "phoneNumber" IS NOT NULL
  AND "phoneNumberVerified" IS NOT TRUE;
```

This clears them. It is the advisory's statement, for PostgreSQL with the default table names [1]:

```sql
UPDATE "user" SET "phoneNumber" = NULL
WHERE "phoneNumber" IS NOT NULL
  AND "phoneNumberVerified" IS NOT TRUE;
```

We ran both on a database that Better Auth 1.7.31 created in SQLite, with four accounts: one verified number, one marked unverified, one with the verified field empty, one with no number. The count returned 2, the update changed 2 rows, and the verified number stayed. `IS NOT TRUE` matters for the third account: `= false` skips an empty field.

People who were halfway through verifying need to add their number again [1].

**The query has a blind spot.** Once the real owner signs in with their code, the account's number is marked verified [3], and the row looks like any other. If the count comes back high, or many unverified numbers share a sign-up date, the accounts worth reading next are those that have both a verified number and a password or social login.

## 43% of last week's downloads predate the fix

```chart
{"title": "better-auth downloads by version, last week", "unit": "%", "rows": [["1.7.16 and newer 1.7", 56.8], ["1.7.0 to 1.7.15", 28.9], ["1.6", 10.4], ["1.5 and older", 3.8]], "note": "npm download counts by version, 21,533,604 in total, read 23 December 2026. The 1.8 beta is 0.2%."}
```

npm counts downloads, build servers included, and does not show which apps use the phone plugin. The share of apps at risk is unknown.

The 1.6 line has no fix. Version 1.6.35 came out on 19 November, 16 days after 1.7.16, and its notes list one change, to refresh tokens [6]. The advisory counts everything below 1.7.16 as affected [1]. An app on 1.6 has to move to 1.7.

## Eleven sibling advisories are missing from npm audit

`npm audit` reports from GitHub's global advisory database. The project published 12 advisories on 3 November, the day 1.7.16 came out [4]. We looked each one up in the global database on 23 December. One is there: the phone number flaw, added on 22 December. A lower-rated duplicate of it had been listed since 1 December. The other eleven answer "Not Found".

| Better Auth on 23 December | What npm audit says |
| --- | --- |
| 1.7.15 | 1 high: the phone number flaw |
| 1.7.16 | found 0 vulnerabilities |
| 1.7.31 | found 0 vulnerabilities |

So 1.7.15 shows one problem out of a longer list. One of the missing ones also ends in phone sign-in: a staff role allowed to edit users could put its own number on another person's account, mark it verified and sign in as them [5]. Others cover sessions that stay valid after being revoked, and OAuth sign-in that treats an unverified email as verified [4].

## Deploy first, clear second

1. See what you run: `npm ls better-auth`.
2. Update: `npm install better-auth@1.7.31`. If you also install `@better-auth/expo`, `@better-auth/electron`, `@better-auth/passkey` or `@better-auth/stripe`, move them to the same version; 1.7.16 carried fixes for each [2].
3. Check custom admin roles. Changing a phone number through the admin endpoint now needs the `user:set-phone` permission, so a support role that did this last week gets refused until you grant it [2][5].
4. Deploy, then run the count and the update. In the other order, the old version can save new unverified numbers between the cleanup and the deploy.
