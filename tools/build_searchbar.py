#!/usr/bin/env python3
"""How expensive is a broken search bar? — a Hongdam Studio article with charts and a calculator (her ask 2026-12-04:
the motdang.net search bill, "make the article better ... add some charts", then "give it the hongdam studio look").

    python3 tools/build_searchbar.py

Reads data/studio/broken-search-bar.html (the article body). Writes docs/studio/broken-search-bar/index.html in the
Studio note frame (tools/build_studio.py head, top, bar). Look: docs/assets/searchbar.css; charts and calculator:
docs/assets/searchbar.js. English only.
"""
import hashlib
import html
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_shop as B  # noqa: E402
import build_studio as S  # noqa: E402

E = html.escape
HERE, DOCS, SITE = B.HERE, B.DOCS, B.SITE
PATH = "studio/broken-search-bar/"
DATE = "2026-12-04"
TITLE = "How expensive is a broken search bar?"
DEK = ("The search box on motdang.net cost us US$1,153 in nine weeks. People used it about 115 times. "
       "OpenAI's crawler used it 3.2 million times, following links our own results pages handed it.")
DESC = ("A search box cost US$1,153 in nine weeks. OpenAI's crawler made 87% of the searches, following links our own "
        "results pages handed it. The bill, the bots, the fix, and a calculator for your own numbers.")
BODY = open(os.path.join(HERE, "data", "studio", "broken-search-bar.html"), encoding="utf-8").read()
_A = [os.path.join(DOCS, "assets", "searchbar." + x) for x in ("css", "js")]
V = hashlib.sha1(b"".join(open(p, "rb").read() for p in _A if os.path.exists(p))).hexdigest()[:8]


def page():
    lang = "en"
    ld = [S.org_ld(), {"@type": "BlogPosting", "@id": SITE + "/" + PATH, "url": SITE + "/" + PATH, "headline": TITLE,
                       "description": DESC, "datePublished": DATE, "inLanguage": "en",
                       "author": {"@id": SITE + "/studio/#org"}, "publisher": {"@id": SITE + "/studio/#org"}}]
    out = S.head(lang, "%s · Hongdam Studio" % TITLE, DESC, PATH, og_alt=TITLE, ld=ld, kind="article")
    out = out.replace("</head>", '<meta property="article:published_time" content="%s">\n'
                      '<link rel="stylesheet" href="/assets/searchbar.css?v=%s">\n</head>' % (DATE, V))
    out += '<body class="studio s-notepage">\n' + S.top(lang, [])
    out += '<div class="s-room">\n' + S.bar(lang) + '</div>\n'
    out += '<main id="main" class="s-wrap"><article class="s-note sb" style="--line:var(--c-fix)">\n'
    out += '<p class="s-meta"><span class="s-beat">Cloud costs</span> · <time datetime="%s">4 December 2026</time> · 5 minutes to read</p>\n' % DATE
    out += '<h1>%s</h1>\n<p class="s-dek">%s</p>\n<p class="share-row">%s</p>\n' % (E(TITLE), E(DEK), B.share_btn(lang))
    out += BODY + '</article>\n</main>\n'
    f = B.foot(lang)
    return out + f.replace("</body>", '<script type="module" src="/assets/studio.js?v=%s"></script>\n'
                                      '<script defer src="/assets/searchbar.js?v=%s"></script>\n</body>' % (S.V_JS, V))


def band():
    """The link on the Studio front page (tools/build_studio.py front())."""
    return ('<section class="s-wrap cs-band"><a class="cs-off" href="/%s"><span><b>%s</b> '
            'US$1,153 in nine weeks, mostly GPTBot. The bill, the bots, the fix, and a calculator.</span><span class="s-go">Open</span></a></section>\n'
            % (PATH, E(TITLE)))


def main():
    B.write(PATH + "index.html", page())
    print("broken search bar: 1 page")
    return 0


if __name__ == "__main__":
    sys.exit(main())
