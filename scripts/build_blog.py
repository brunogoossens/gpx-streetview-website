#!/usr/bin/env python3
"""Build the blog and sitemap.xml from blog-src/posts/.

Each post is published from its date on (Europe/Brussels). The server runs
this script every night from cron, so a scheduled post appears on its date
without a deploy. Posts with a later date are not written, not listed and
not in the sitemap.

    python3 scripts/build_blog.py                  # build for today
    python3 scripts/build_blog.py --today 2027-01-05   # preview another date

Writes blog/index.html, blog/<slug>.html and sitemap.xml (all git-ignored).
Only the standard library is used.
"""

import argparse
import datetime as dt
import html
import os
import re
import sys
from pathlib import Path
from zoneinfo import ZoneInfo

SITE = "https://gpx-street-viewer.codemountain.be"
STORE = "https://chromewebstore.google.com/detail/gpx-street-view-flythroug/ebpfgdmdcfeahplgplkachgaihacdikn"
TZ = ZoneInfo("Europe/Brussels")

ROOT = Path(__file__).resolve().parent.parent
SOURCES = ROOT / "blog-src" / "posts"
BLOG = ROOT / "blog"

# Pages outside the blog that belong in the sitemap.
STATIC_PAGES = [
    ("/", "2026-12-15", "monthly", "1.0"),
    ("/privacy.html", "2026-12-15", "yearly", "0.3"),
    ("/mobile/privacy.html", "2026-10-27", "yearly", "0.3"),
    ("/mobile/support.html", "2026-10-27", "yearly", "0.3"),
]

FIELDS = ("title", "date", "label", "summary", "description", "image", "cta")

GTAG = """  <!-- Google tag (gtag.js) -->
  <script async src="https://www.googletagmanager.com/gtag/js?id=AW-1010761588"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag() { dataLayer.push(arguments); }
    gtag('js', new Date());
    gtag('config', 'AW-1010761588');
  </script>"""

HEADER = f"""  <header>
    <a class="wordmark" href="../">GPX Street View Flythrough</a>
    <nav>
      <a class="btn btn-secondary" href="./">Blog</a>
      <a class="btn"
        href="{STORE}">Add
        to Chrome</a>
    </nav>
  </header>"""

FOOTER = """  <footer>
    <a href="../">Home</a>
    <a href="./">Blog</a>
    <a href="../privacy.html">Privacy Policy</a>
  </footer>"""


def read_post(path):
    text = path.read_text(encoding="utf-8")
    match = re.match(r"\s*<!--(.*?)-->\s*", text, re.S)
    if not match:
        sys.exit(f"{path}: missing the <!-- ... --> header")
    meta = {}
    for line in match.group(1).strip().splitlines():
        key, sep, value = line.partition(":")
        if sep:
            meta[key.strip()] = value.strip()
    missing = [f for f in FIELDS if f not in meta]
    if missing:
        sys.exit(f"{path}: missing {', '.join(missing)}")
    meta["date"] = dt.date.fromisoformat(meta["date"])
    meta["slug"] = path.stem
    meta["body"] = text[match.end():].rstrip()
    return meta


def e(text):
    """Escape for HTML text and double-quoted attributes."""
    return html.escape(text, quote=False).replace('"', "&quot;")


def nice_date(day):
    return f"{day.day} {day:%B %Y}"


def indent(text, spaces):
    pad = " " * spaces
    return "\n".join(pad + line if line.strip() else "" for line in text.splitlines())


def render_post(post):
    url = f"{SITE}/blog/{post['slug']}.html"
    image = f"{SITE}/blog/{post['image']}"
    return f"""<!DOCTYPE html>
<html lang="en">

<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>{e(post['title'])} — GPX Street View Flythrough</title>
  <meta name="description" content="{e(post['description'])}" />
  <link rel="canonical" href="{url}" />
  <link rel="icon" type="image/png" sizes="48x48" href="../icon48.png" />
  <link rel="stylesheet" href="blog.css" />

  <meta property="og:type" content="article" />
  <meta property="og:title" content="{e(post['title'])}" />
  <meta property="og:description" content="{e(post['summary'])}" />
  <meta property="og:url" content="{url}" />
  <meta property="og:image" content="{image}" />
  <meta name="twitter:card" content="summary_large_image" />

  <script type="application/ld+json">
  {{
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "headline": "{e(post['title'])}",
    "datePublished": "{post['date'].isoformat()}",
    "image": "{image}",
    "mainEntityOfPage": "{url}"
  }}
  </script>
{GTAG}
</head>

<body>

{HEADER}

  <main>
    <h1>{e(post['title'])}</h1>
    <p class="meta">{nice_date(post['date'])}</p>

{indent(post['body'], 4)}

    <div class="cta">
      <p>{e(post['cta'])}</p>
      <a class="btn"
        href="{STORE}">Add
        to Chrome</a>
    </div>
  </main>

{FOOTER}

</body>

</html>
"""


def render_index(posts):
    items = "\n".join(
        f"""      <li>
        <p class="meta">{nice_date(p['date'])} · {e(p['label'])}</p>
        <a href="{p['slug']}.html">{e(p['title'])}</a>
        <p>{e(p['summary'])}</p>
      </li>"""
        for p in posts
    )
    return f"""<!DOCTYPE html>
<html lang="en">

<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Blog — GPX Street View Flythrough</title>
  <meta name="description" content="News, new features and tips for GPX Street View Flythrough, the Chrome extension that previews your GPX route in Google Street View." />
  <link rel="canonical" href="{SITE}/blog/" />
  <link rel="icon" type="image/png" sizes="48x48" href="../icon48.png" />
  <link rel="stylesheet" href="blog.css" />
{GTAG}
</head>

<body>

{HEADER}

  <main>
    <h1>Blog</h1>
    <p class="meta">New features and tips for GPX Street View Flythrough.</p>

    <ul class="post-list">
{items}
    </ul>
  </main>

{FOOTER}

</body>

</html>
"""


def render_sitemap(posts):
    urls = list(STATIC_PAGES)
    if posts:
        urls.append(("/blog/", posts[0]["date"].isoformat(), "weekly", "0.6"))
    urls += [(f"/blog/{p['slug']}.html", p["date"].isoformat(), "yearly", "0.6") for p in posts]
    body = "\n".join(
        f"""  <url>
    <loc>{SITE}{path}</loc>
    <lastmod>{lastmod}</lastmod>
    <changefreq>{freq}</changefreq>
    <priority>{prio}</priority>
  </url>"""
        for path, lastmod, freq, prio in urls
    )
    return f"""<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
{body}
</urlset>
"""


def write(path, text):
    """Write only when changed, via a temp file, so a visitor never gets half a page."""
    if path.exists() and path.read_text(encoding="utf-8") == text:
        return False
    tmp = path.with_name(f".{path.name}.tmp")
    tmp.write_text(text, encoding="utf-8")
    os.replace(tmp, path)
    return True


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--today", type=dt.date.fromisoformat, help="build as if it were this date (YYYY-MM-DD)")
    args = parser.parse_args()
    today = args.today or dt.datetime.now(TZ).date()

    posts = sorted((read_post(p) for p in SOURCES.glob("*.html")), key=lambda p: p["date"], reverse=True)
    live = [p for p in posts if p["date"] <= today]
    later = [p for p in posts if p["date"] > today]

    changed = []
    for post in live:
        if write(BLOG / f"{post['slug']}.html", render_post(post)):
            changed.append(f"blog/{post['slug']}.html")
    # A post moved to a later date must disappear again.
    for post in later:
        page = BLOG / f"{post['slug']}.html"
        if page.exists():
            page.unlink()
            changed.append(f"removed blog/{post['slug']}.html")
    if write(BLOG / "index.html", render_index(live)):
        changed.append("blog/index.html")
    if write(ROOT / "sitemap.xml", render_sitemap(live)):
        changed.append("sitemap.xml")

    upcoming = f", next: {later[-1]['slug']} on {later[-1]['date']}" if later else ""
    print(f"{dt.datetime.now(TZ):%Y-%m-%d %H:%M} built for {today}: {len(live)} live, {len(later)} scheduled{upcoming}."
          + (f" Changed: {', '.join(changed)}" if changed else " No changes."))


if __name__ == "__main__":
    main()
