#!/usr/bin/env python3
"""Build hongdam.net/esim in the shop's five languages from data/esim.json.

    python3 tools/build_esim.py

Writes docs/esim/index.html (English) and docs/<lang>/esim/index.html (th, my, zh, de) in the shop's frame
(tools/build_shop.py head, top and foot, the tours line colour), and the eSIM rows of docs/sitemap.xml between
ESIM markers. docs/assets/esim.js runs the page; functions/api/esim/[[path]].js sells the plans.
Her ask 2026-10-24: "hongdam should have a way for a user to download a digital sim directly, right on the
spot, with us collecting a small revenue every time it happens."
"""
import hashlib
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_shop as B  # noqa: E402  (loads the shop's data; builds nothing until its main())

E = B.E
ESIM = json.load(open(os.path.join(B.HERE, "data", "esim.json"), encoding="utf-8"))
PATH = "esim/"
# Words the Buy page already has in every language, used here as they are.
SHARED = ["reach", "next", "sending", "order", "payNow", "pp", "scan", "slip", "slipBtn", "checking", "paid", "msgUs", "noscript", "home"]


def ver(name):
    p = os.path.join(B.DOCS, "assets", name)
    return hashlib.sha1(open(p, "rb").read()).hexdigest()[:8] if os.path.exists(p) else "0"


def words(lang):
    shop = B.SHOP["ui"][lang]
    u = dict(ESIM["ui"][lang])
    for k in SHARED:
        u[k] = shop[k]
    u["err"] = {**shop["err"], **ESIM["ui"][lang]["err"]}
    return u


def countries(lang):
    """The country list for the page: its name in this language and the Airalo link in this language
    (Airalo has no Burmese pages; the English one serves)."""
    out = []
    for c in ESIM["countries"]:
        links = c.get("airalo") or {}
        out.append({"id": c["id"], "n": B.tr(c["n"], lang), "airalo": links.get(lang) or links.get("en")})
    return out


def page(lang):
    u = words(lang)
    tours = next(c for c in B.SHOP["cats"] if c["id"] == "tours")
    out = B.head(lang, u["title"], u["desc_on" if ESIM["onspot"] else "desc_off"], PATH, og="og/esim.jpg")
    out = out.replace("</head>", '<link rel="stylesheet" href="/assets/esim.css?v=%s">\n</head>' % ver("esim.css"), 1)
    out += '<body class="p-esim" style="--line:var(--c-tours)">\n' + B.top(lang, PATH) + "<main>\n"
    out += '<p class="back"><a href="%s">← %s</a></p>\n' % (B.url(lang, "tours/"), E(B.tr(tours["n"], lang)))
    sub = ' <small lang="th">%s</small>' % E(u["sub"]) if u.get("sub") and lang != "th" else ""
    out += "<h1>%s%s</h1>\n" % (E(u["h1"]), sub)
    out += B.job(ESIM["stops"], lang, cls="big") + "\n"
    out += '<p class="lede">%s</p>\n' % E(u["lede"])
    out += ('<div id="esim-app" hidden>\n'
            '<label class="field">%s<select id="esim-c" name="c"></select></label>\n'
            '<section class="way" id="esim-phone"><h3>%s</h3><p>%s</p></section>\n'
            '<section id="esim-mine" hidden></section>\n'
            '<section id="esim-plans" hidden></section>\n'
            '<section class="way" id="esim-card" hidden></section>\n'
            '</div>\n' % (E(u["whereH"]), E(u["phoneH"]), E(u["phone"])))
    out += '<noscript><p>%s</p><p><a class="btn" href="%s">LINE</a></p></noscript>\n</main>\n' % (E(u["noscript"]), B.LINE_URL)
    data = {"lang": lang, "lineUrl": B.LINE_URL, "onspot": ESIM["onspot"], "countries": countries(lang), "ui": u}
    out += '<script type="application/json" id="esim">%s</script>\n' % json.dumps(data, ensure_ascii=False).replace("</", "<\\/")
    out += '<script type="module" src="/assets/esim.js?v=%s"></script>\n' % ver("esim.js")
    return out + B.foot(lang, group="tours")


def sitemap():
    """The eSIM pages in docs/sitemap.xml between ESIM markers, each with its other languages."""
    from datetime import date
    p = os.path.join(B.DOCS, "sitemap.xml")
    xml = open(p, encoding="utf-8").read()
    was = dict(re.findall(r"<loc>([^<]+)</loc>\s*<lastmod>([^<]+)</lastmod>", xml))
    alts = "".join('    <xhtml:link rel="alternate" hreflang="%s" href="%s%s"/>\n' % (l, B.SITE, B.url(l, PATH)) for l in B.LANGS)
    alts += '    <xhtml:link rel="alternate" hreflang="x-default" href="%s%s"/>\n' % (B.SITE, B.url("en", PATH))
    rows = []
    for l in B.LANGS:
        loc = B.SITE + B.url(l, PATH)
        day = date.today().isoformat() if (B.pre(l) + PATH + "index.html") in B.CHANGED or loc not in was else was[loc]
        rows.append("  <url>\n    <loc>%s</loc>\n    <lastmod>%s</lastmod>\n    <changefreq>monthly</changefreq>\n%s  </url>\n" % (loc, day, alts))
    block = "<!-- ESIM:START -->\n" + "".join(rows) + "  <!-- ESIM:END -->"
    if "<!-- ESIM:START -->" in xml:
        a, b = xml.index("<!-- ESIM:START -->"), xml.index("<!-- ESIM:END -->") + len("<!-- ESIM:END -->")
        xml = xml[:a] + block + xml[b:]
    else:
        i = xml.rindex("</urlset>")
        xml = xml[:i] + "  " + block + "\n" + xml[i:]
    open(p, "w", encoding="utf-8").write(xml)


def data_js():
    """functions/_esim_data.js: each country's English name and its code at the wholesale account (ISO for a
    country; a region's own code, set in data/esim.json as "code", or none until it is)."""
    rows = {c["id"]: {"en": c["n"]["en"], "code": c.get("code", c["id"] if len(c["id"]) == 2 else None)} for c in ESIM["countries"]}
    js = ("// Written by tools/build_esim.py from data/esim.json; changes go there.\nexport const COUNTRIES = %s\n"
          % json.dumps(rows, ensure_ascii=False, indent=1))
    p = os.path.join(B.HERE, "functions", "_esim_data.js")
    if not os.path.exists(p) or open(p, encoding="utf-8").read() != js:
        open(p, "w", encoding="utf-8").write(js)


def main():
    data_js()
    for lang in B.LANGS:
        B.write(B.pre(lang) + PATH + "index.html", page(lang))
    sitemap()
    missing = sorted(k for lang in B.LANGS for k in ESIM["ui"]["en"] if k not in ESIM["ui"][lang])
    print("eSIM pages: %d languages, %d countries, on the spot %s%s" % (
        len(B.LANGS), len(ESIM["countries"]), "on" if ESIM["onspot"] else "off", (", missing words: %s" % missing) if missing else ""))


if __name__ == "__main__":
    main()
