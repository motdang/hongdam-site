#!/usr/bin/env python3
"""private/ and its copy in Cloudflare KV: client invoices and agreements, and the paid studio pages.

    eval "$(~/.claude/bin/cfenv)"
    python3 tools/private_pages.py pull      KV into private/ (a file changed here is left alone, and named)
    python3 tools/private_pages.py push      private/ into KV, changed files only; live within a minute
    python3 tools/private_pages.py list      what KV holds, and which files differ here

This repo is public, so private/ is in .gitignore. KV RT_LIMIT, key private:<path>; functions/_private.js reads it.
    private/invoices.json, agreements.json          the words (tools/build_invoice.py, tools/build_agreement.py)
    private/data/                                   what the slip check and the signing read
    private/pages/<kind>/<name>.html                the pages
Nothing here deletes from KV.
"""
import json
import os
import pathlib
import sys
import urllib.error
import urllib.parse
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent / "private"
SPACE = "0d23c95848b9409cbdf785c13aa252a7"
PRE = "private:"


def api(path, data=None):
    base = f"https://api.cloudflare.com/client/v4/accounts/{os.environ['CLOUDFLARE_ACCOUNT_ID']}/storage/kv/namespaces/{SPACE}/"
    req = urllib.request.Request(base + path, data=data, method="PUT" if data is not None else "GET",
                                 headers={"Authorization": "Bearer " + os.environ["CLOUDFLARE_API_TOKEN"],
                                          "Content-Type": "application/octet-stream"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read()


def value(rel):
    return "values/" + urllib.parse.quote(PRE + rel, safe="")


def remote():
    out, cur = {}, ""
    while True:
        r = json.loads(api("keys?" + urllib.parse.urlencode({"prefix": PRE, **({"cursor": cur} if cur else {})})))
        for k in r["result"]:
            rel = k["name"][len(PRE):]
            if ".." in rel.split("/") or rel.startswith("/"):
                raise SystemExit(f"private_pages: odd key {k['name']!r}")
            out[rel] = api(value(rel))
        cur = (r.get("result_info") or {}).get("cursor") or ""
        if not cur:
            return out


def local():
    return {p.relative_to(ROOT).as_posix(): p.read_bytes() for p in sorted(ROOT.rglob("*"))
            if p.is_file() and not p.name.startswith(".")}


def main():
    what = sys.argv[1] if len(sys.argv) == 2 else ""
    if what not in ("pull", "push", "list"):
        raise SystemExit(__doc__)
    if not os.environ.get("CLOUDFLARE_API_TOKEN"):
        raise SystemExit('private_pages: run  eval "$(~/.claude/bin/cfenv)"  first')
    there, here = remote(), local()
    if what == "pull":
        for rel, b in there.items():
            if rel in here:
                if here[rel] != b:
                    print("differs, left alone:", rel)
                continue
            p = ROOT / rel
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_bytes(b)
            print("pulled", rel)
    elif what == "push":
        for rel, b in here.items():
            if there.get(rel) != b:
                api(value(rel), b)
                print("pushed", rel, len(b))
    else:
        for rel in sorted({*there, *here}):
            print("same   " if there.get(rel) == here.get(rel) else "only KV" if rel not in here else
                  "only here" if rel not in there else "differs", rel)


if __name__ == "__main__":
    try:
        main()
    except urllib.error.HTTPError as x:
        raise SystemExit(f"private_pages: Cloudflare said {x.code} {x.reason}")
