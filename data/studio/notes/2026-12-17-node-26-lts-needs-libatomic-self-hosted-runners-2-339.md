{"title": "lts/* now installs Node 26, which fails on self-hosted runners that lack libatomic", "title_th": "lts/* ใน setup-node ตอนนี้ได้ Node 26 ซึ่งรันไม่ขึ้นบน self-hosted runner ที่ไม่มี libatomic", "date": "2026-12-17", "beat": "automation",
 "dek": "Node 25 and 26 link against libatomic.so.1; Node 24 does not. GitHub's runner image added the library in 2.339.1 on 16 December. Runner 2.339 also ships no 32-bit ARM build.",
 "dek_th": "Node 25 และ 26 ต้องใช้ไลบรารี libatomic.so.1 แต่ Node 24 ไม่ต้องใช้ อิมเมจ runner ของ GitHub เพิ่งใส่ไลบรารีนี้ในรุ่น 2.339.1 เมื่อ 16 ธ.ค. และ runner 2.339 ไม่มีรุ่นสำหรับ ARM 32 บิตแล้ว",
 "cards": ["ai-automation", "bots"],
 "card": {"big": "Node 26 needs libatomic", "sub": "Self-hosted GitHub runners, measured 17 December"},
 "sources": [
  {"t": "Node v26 not working in Docker image after installing Node due to missing libatomic · Issue #4591 · actions/runner", "u": "https://github.com/actions/runner/issues/4591"},
  {"t": "Install libatomic so Node.js 25+ works in the runner image and on self-hosted Linux runners · Pull Request #4640 · actions/runner", "u": "https://github.com/actions/runner/pull/4640"},
  {"t": "Release v2.339.0 · actions/runner", "u": "https://github.com/actions/runner/releases/tag/v2.339.0"},
  {"t": "Release v2.339.1 · actions/runner", "u": "https://github.com/actions/runner/releases/tag/v2.339.1"},
  {"t": "chore(runner): remove bundled node20 · Pull Request #4836 · actions/runner", "u": "https://github.com/actions/runner/pull/4836"},
  {"t": "Node 20 is no longer available in GitHub Actions - GitHub Changelog", "u": "https://github.blog/changelog/2026-09-23-node-20-is-no-longer-available-in-github-actions/"},
  {"t": "Actions for ARM32 Linux & Windows retirement - GitHub Changelog", "u": "https://github.blog/changelog/2026-11-12-actions-for-arm32-linux-windows-retirement/"},
  {"t": "Self-hosted runners reference · GitHub Docs", "u": "https://docs.github.com/en/actions/reference/runners/self-hosted-runners"},
  {"t": "Node.js — Node.js Releases", "u": "https://nodejs.org/en/about/previous-releases"},
  {"t": "setup-node advanced usage · actions/setup-node", "u": "https://github.com/actions/setup-node/blob/main/docs/advanced-usage.md"}
 ]}
---
A self-hosted runner is a machine you register with GitHub to run your own workflow jobs: a server, a Raspberry Pi, or a container in a Kubernetes cluster. On those machines, a workflow that installs Node with `actions/setup-node` and asks for `lts/*`, `26` or `25` gets a Node that stops on its first command:

```
node: error while loading shared libraries: libatomic.so.1: cannot open shared object file
```

A shared library is code a program loads from the system when it starts, rather than carrying inside itself. From version 25, the official Linux builds of Node load `libatomic.so.1` [1]. Many server installs and slim container images do not have it. GitHub's own runner container image lacked it until 2.339.1, published 16 December 2026 [2][4].

`lts/*` is the alias that means "the newest long-term-support Node", and setup-node accepts it [10]. Node 26 has carried long-term support since 26.13.0 on 28 October 2026 [9], so `lts/*` now resolves to 26. A workflow that has said `lts/*` for years moved from Node 24 to Node 26 without a change to its file.

## Node 25 and 26 load libatomic; Node 24 does not

We downloaded the official Linux builds from nodejs.org on 17 December 2026 and listed the libraries each `node` binary asks for at start (`objdump -p`, the NEEDED lines).

| Build | linux-x64 needs libatomic.so.1 | linux-arm64 needs libatomic.so.1 |
|---|---|---|
| Node 24.24.0 (LTS) | no | no |
| Node 25.9.0 | yes | yes |
| Node 26.15.0 (LTS) | yes | yes |

The runner's maintainers found the same cut-over at Node 25 [2]. GitHub's runner carries its own Node 24 for running actions, so the runner itself starts; the failure comes later, in the step that runs the Node a workflow installed [2].

## GitHub's runner image added the library on 16 December

We read the build history of `ghcr.io/actions/actions-runner`, the runner image GitHub publishes for containers, on 17 December 2026.

| Image tag | Built (UTC) | libatomic1 in its install step |
|---|---|---|
| 2.338.2 | 11 Nov 2026 | no |
| 2.339.1 (also `latest`) | 16 Dec 2026 | yes |

The issue was reported on 30 July 2026 against runner 2.336.0 [1]. Tags from 2.336.0, where it was reported, to 2.338.2 lack the library. The fix also changed the runner's `installdependencies.sh` script to install `libatomic1` on Debian and Ubuntu, `libatomic` with dnf or yum, and `libatomic1` with zypper [2].

A runner installed on a server, outside a container, updates itself to whatever version GitHub's service offers. On 17 December 2026 the service's download list for runners still offered 2.338.2 on every platform; 2.339.0 and 2.339.1 exist only as GitHub releases so far [3][4]. The library fix reaches a server only through its own package manager.

## The fix, three ways

On a Debian or Ubuntu runner machine:

```bash
sudo apt-get install -y libatomic1
```

On Fedora, RHEL or Amazon Linux: `sudo dnf install -y libatomic`. Then check what any installed Node is missing:

```bash
ldd "$(command -v node)" | grep 'not found'
```

No output means nothing is missing.

In a Kubernetes or Docker setup, move the image tag to `2.339.1`, or add `libatomic1` to your own image's install line if you build on top of an older one.

Or pin the workflow until the machines are fixed:

```yaml
- uses: actions/setup-node@v7
  with:
    node-version: 24
```

Node 24 stays on long-term support until April 2028 [9].

## Runner 2.339 also ends 32-bit ARM and the last Node 20 switches

Runner 2.339.0, released 10 December 2026, removes the copy of Node 20 it used to carry [3][5]. Actions that declare `node12`, `node16` or `node20` still load and run on Node 24, and the `ACTIONS_ALLOW_USE_UNSECURE_NODE_VERSION` setting no longer changes anything [5]. On GitHub's hosted machines that has been the case since 23 September 2026 [6]. We read the latest release of 40 widely used actions on 17 December 2026 (checkout, setup-node, cache, the Docker, AWS, Azure and Google login actions, wrangler-action and others): 38 declare `node24` and 2 are composite actions, which run other steps and declare no Node at all.

The 2.339.0 and 2.339.1 releases have no `linux-arm` package; 2.338.2 was the last one with it [3][4]. That is 32-bit ARM Linux: a 32-bit Raspberry Pi OS, or an early Pi 2 board. GitHub ended 32-bit ARM jobs on its hosted runners by 8 December 2026, because Node 24 does not support 32-bit ARM [7]. GitHub stops giving jobs to a self-hosted runner 63 days after a newer version becomes available [8]. When the service starts offering 2.339, a 32-bit ARM runner has no package to update to. What GitHub does with such a runner on day 64 is not written in any page we read today. A Pi 3, 4 or 5 runs the 64-bit Raspberry Pi OS, which uses the `linux-arm64` package.
