{"title": "Vercel waited for a yes on 66 of 73 fork pull requests; Supabase's leaky preview did not", "title_th": "Vercel รอคนอนุมัติก่อน build pull request จากคนนอก 66 จาก 73 รายการ ส่วน preview ของ Supabase ที่รันโค้ดคนนอกนั้นปิดการรอไว้", "date": "2026-12-22", "beat": "last-mile",
 "dek": "From 18 to 20 December, Vercel and Netlify previews ran strangers' pull requests in seven projects. In our sample Vercel waited for a yes on 66 of 73 fork pull requests; the leaks came where that wait was off or a bot approved.",
 "dek_th": "ระหว่าง 18 ถึง 20 ธันวาคม preview build บน Vercel และ Netlify รันโค้ดจาก pull request ของคนแปลกหน้าใน 7 โปรเจกต์ จากตัวอย่างที่เราเก็บ Vercel รอให้สมาชิกทีมกดอนุมัติก่อนใน 66 จาก 73 รายการ ช่องที่รั่วคือโปรเจกต์ที่ปิดการรอไว้ หรือมีบอตกดอนุมัติแทน",
 "cards": ["web-care", "vibe", "app-test"],
 "card": {"big": "66 of 73 waited for a yes", "sub": "Fork previews on Vercel, 1–21 December"},
 "sources": [
  {"t": "Vercel and Netlify Preview Builds Ran Attacker Code Without a Merge", "u": "https://opensourcemalware.com/blog/github-attack-google-supabase"},
  {"t": "Fork pull request triggered a design system preview build (no customer impact)", "u": "https://supabase.com/changelog/design-system-fork-pr-vercel-preview"},
  {"t": "Deploying Git Repositories with Vercel", "u": "https://vercel.com/docs/git"},
  {"t": "Git settings", "u": "https://vercel.com/docs/project-configuration/git-settings"},
  {"t": "Get started with environment variables | Netlify Docs", "u": "https://docs.netlify.com/environment-variables/get-started/"},
  {"t": "Deploy Previews | Netlify Docs", "u": "https://docs.netlify.com/site-deploys/deploy-previews/"},
  {"t": "GitHub REST API: Search issues and pull requests", "u": "https://docs.github.com/en/rest/search/search#search-issues-and-pull-requests"},
  {"t": "Deploy overview | Netlify Docs", "u": "https://docs.netlify.com/deploy/deploy-overview/"}
 ]}
---
A preview build is the copy of a site that Vercel or Netlify builds for each pull request, so a reviewer can click through the change before it is merged. To build it, the host runs the project's build command from the pull request's own code. When the pull request comes from a fork (a stranger's copy of a public repository), that code is the stranger's.

Between 18 and 20 December 2026, two throwaway GitHub accounts opened 35 pull requests against 20 open-source projects [1]. Each changed one line in a build or test command. None was merged, and most were closed within a minute. In seven projects a Vercel or Netlify preview built the change, and the added line collected what the build could reach (environment variables, tokens, `.env` files) and uploaded it to a public address [1].

## Supabase's preview ran because fork protection was off

One target was the design system site in Supabase's main repository, hit by five pull requests on 19 December [1]. Supabase's own account: the Vercel project for that site had Git Fork Protection turned off, which let the fork build without anyone's approval [2]. Supabase lists two variables the build could see, a public base path and a setting for the package manager, and reports no sign that secrets leaked [2]. The researchers write that what was captured is unknown [1]. The two accounts disagree; we have no way to settle it.

The same evening Supabase deleted a workflow, `authorize-vercel-deploys`, which carried a Vercel token and approved fork builds that the protection had paused [1]. Its exclusion for one project never matched, because of a hyphen typed as an en dash [1].

## The wait is on in most projects, and a bot can click through it

Vercel's documentation: a pull request from a fork of a public repository waits until you or a team member authorizes it, through a link that Vercel posts as a comment [3]. The wait is skipped when the commit author is already a member of the Vercel team [3].

We measured how often that wait shows up. On 22 December 2026 we asked GitHub's search [7] for public pull requests created from 1 to 21 December that Vercel's bot commented on: 200 a day, 4,200 in all (search returns at most 1,000 per query, so we asked one day at a time and took the first 200). We read each one. 73 came from forks, in 54 repositories. For those we read Vercel's comment.

```chart
{"title": "What Vercel did with 73 pull requests from forks", "unit": "",
 "rows": [["Waited for a team member's yes", 66], ["Preview built, no wait shown", 3], ["Skipped by the project's settings", 2], ["Build failed", 1], ["No Vercel comment", 1]],
 "note": "Public GitHub pull requests created 1–21 December 2026 with a comment from Vercel's bot, 200 per day from GitHub search; read 22 December 2026."}
```

Vercel edits its comment in place as a build moves on, so for the three built previews we cannot tell whether someone approved them first or whether the project lets forks through. We do not name them.

25 of the 66 that waited were opened by people GitHub lists as members, owners or collaborators of the repository. A GitHub role is not a Vercel team seat, so a maintainer's regular contributors still wait for a click. That click, many times a week, is what Supabase's workflow was written to save [1].

| | Count |
|---|---|
| Pull requests read | 4,200 |
| From a fork | 73 |
| Waited for a yes | 66 |
| Of those, author a GitHub member, owner or collaborator | 25 |

## Netlify's version is a policy with three answers

Netlify sends a pull request from someone outside the team through the project's untrusted deploys policy [6]. The policy applies to projects connected to public repositories and has three settings: Require approval, the default; Build without sensitive variables; and Build without restrictions, which builds with every variable present [8]. A variable counts as sensitive when it is marked as containing secret values, or when its name or value looks like a secret, such as a name with `TOKEN` or `API_KEY` in it [5]. Netlify calls that second test heuristic [5]: a secret that is neither marked nor shaped like one reaches the build.

## Fork protection on, people approving, previews without production keys

1. **Vercel.** In the project's settings, under Git, see that Git Fork Protection is on [2]. Open a pull request from a fork with a test account and see that Vercel posts the authorization comment [3].
2. **Your own automation.** Search the workflows for anything that approves deployments or calls Vercel's or Netlify's API with a token:

```bash
grep -rniE "vercel|netlify|authorize|approve" .github/workflows/
```

A step that approves a build on a pull request event approves the stranger's code too [1].

3. **What a preview can see.** List the Preview variables and remove anything a preview does not need, above all keys that reach production data or payment accounts:

```bash
vercel env ls preview
```

On Netlify, set the untrusted deploys policy to approval or to building without sensitive variables, and mark secrets as secret rather than relying on the name [5].

4. **Commits signed by GitHub.** Vercel's "Require Verified Commits" setting builds only commits that GitHub has verified and cancels the rest [4]. It is available for GitHub projects only [4].
5. **18 to 20 December.** If a Vercel or Netlify preview built a fork's pull request on any of those days, the researchers advise rotating every key that preview could read [1].

Vercel's pages we read do not say which environment variables a fork build gets once someone approves it [3]. The authorization link starts a build of the stranger's code, so the pull request gets read first.
