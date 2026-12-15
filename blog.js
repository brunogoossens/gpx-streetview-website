// The blog: posts in blog-src/posts/<slug>.html, each published from its
// date on (Europe/Brussels). Pages are rendered per request, so a scheduled
// post appears on its date without a deploy or a rebuild.

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const SITE = "https://gpx-street-viewer.codemountain.be";
const STORE =
  "https://chromewebstore.google.com/detail/gpx-street-view-flythroug/ebpfgdmdcfeahplgplkachgaihacdikn";

// Pages outside the blog that belong in the sitemap.
const STATIC_PAGES = [
  ["/", "2026-12-15", "monthly", "1.0"],
  ["/privacy.html", "2026-12-15", "yearly", "0.3"],
  ["/mobile/privacy.html", "2026-10-27", "yearly", "0.3"],
  ["/mobile/support.html", "2026-10-27", "yearly", "0.3"],
];

const FIELDS = ["title", "date", "label", "summary", "description", "image", "cta"];

/** Today in Brussels as YYYY-MM-DD. BLOG_TODAY overrides it, to preview a later date. */
export function today() {
  if (process.env.BLOG_TODAY) return process.env.BLOG_TODAY;
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels" }).format(new Date());
}

/** Reads all posts, newest first. Throws on a post with a missing field. */
export function loadPosts(dir) {
  return readdirSync(dir)
    .filter((f) => f.endsWith(".html"))
    .map((f) => {
      const text = readFileSync(join(dir, f), "utf8");
      const m = text.match(/^\s*<!--([\s\S]*?)-->\s*/);
      if (!m) throw new Error(`${f}: missing the <!-- ... --> header`);
      const post = { slug: f.slice(0, -5), body: text.slice(m[0].length).trimEnd() };
      for (const line of m[1].trim().split("\n")) {
        const i = line.indexOf(":");
        if (i > 0) post[line.slice(0, i).trim()] = line.slice(i + 1).trim();
      }
      const missing = FIELDS.filter((k) => !post[k]);
      if (missing.length) throw new Error(`${f}: missing ${missing.join(", ")}`);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(post.date)) throw new Error(`${f}: date must be YYYY-MM-DD`);
      return post;
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

/** The posts whose date has come. */
export const published = (posts, day = today()) => posts.filter((p) => p.date <= day);

/** Escapes text for HTML text and double-quoted attributes. */
const e = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const niceDate = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};

const indent = (text, n) =>
  text
    .split("\n")
    .map((l) => (l.trim() ? " ".repeat(n) + l : ""))
    .join("\n");

const GTAG = `  <!-- Google tag (gtag.js) -->
  <script async src="https://www.googletagmanager.com/gtag/js?id=AW-1010761588"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag() { dataLayer.push(arguments); }
    gtag('js', new Date());
    gtag('config', 'AW-1010761588');
  </script>`;

const HEADER = `  <header>
    <a class="wordmark" href="../">GPX Street View Flythrough</a>
    <nav>
      <a class="btn btn-secondary" href="./">Blog</a>
      <a class="btn"
        href="${STORE}">Add
        to Chrome</a>
    </nav>
  </header>`;

const FOOTER = `  <footer>
    <a href="../">Home</a>
    <a href="./">Blog</a>
    <a href="../privacy.html">Privacy Policy</a>
  </footer>`;

export function renderPost(post) {
  const url = `${SITE}/blog/${post.slug}.html`;
  const image = `${SITE}/blog/${post.image}`;
  return `<!DOCTYPE html>
<html lang="en">

<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${e(post.title)} — GPX Street View Flythrough</title>
  <meta name="description" content="${e(post.description)}" />
  <link rel="canonical" href="${url}" />
  <link rel="icon" type="image/png" sizes="48x48" href="../icon48.png" />
  <link rel="stylesheet" href="blog.css" />

  <meta property="og:type" content="article" />
  <meta property="og:title" content="${e(post.title)}" />
  <meta property="og:description" content="${e(post.summary)}" />
  <meta property="og:url" content="${url}" />
  <meta property="og:image" content="${image}" />
  <meta name="twitter:card" content="summary_large_image" />

  <script type="application/ld+json">
  ${JSON.stringify({
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    datePublished: post.date,
    image,
    mainEntityOfPage: url,
  }).replace(/</g, "\\u003c")}
  </script>
${GTAG}
</head>

<body>

${HEADER}

  <main>
    <h1>${e(post.title)}</h1>
    <p class="meta">${niceDate(post.date)}</p>

${indent(post.body, 4)}

    <div class="cta">
      <p>${e(post.cta)}</p>
      <a class="btn"
        href="${STORE}">Add
        to Chrome</a>
    </div>
  </main>

${FOOTER}

</body>

</html>
`;
}

export function renderIndex(posts) {
  const items = posts
    .map(
      (p) => `      <li>
        <p class="meta">${niceDate(p.date)} · ${e(p.label)}</p>
        <a href="${p.slug}.html">${e(p.title)}</a>
        <p>${e(p.summary)}</p>
      </li>`
    )
    .join("\n");
  return `<!DOCTYPE html>
<html lang="en">

<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Blog — GPX Street View Flythrough</title>
  <meta name="description" content="News, new features and tips for GPX Street View Flythrough, the Chrome extension that previews your GPX route in Google Street View." />
  <link rel="canonical" href="${SITE}/blog/" />
  <link rel="icon" type="image/png" sizes="48x48" href="../icon48.png" />
  <link rel="stylesheet" href="blog.css" />
${GTAG}
</head>

<body>

${HEADER}

  <main>
    <h1>Blog</h1>
    <p class="meta">New features and tips for GPX Street View Flythrough.</p>

    <ul class="post-list">
${items}
    </ul>
  </main>

${FOOTER}

</body>

</html>
`;
}

export function renderSitemap(posts) {
  const urls = [...STATIC_PAGES];
  if (posts.length) urls.push(["/blog/", posts[0].date, "weekly", "0.6"]);
  for (const p of posts) urls.push([`/blog/${p.slug}.html`, p.date, "yearly", "0.6"]);
  const body = urls
    .map(
      ([path, lastmod, freq, prio]) => `  <url>
    <loc>${SITE}${path}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>${freq}</changefreq>
    <priority>${prio}</priority>
  </url>`
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${body}
</urlset>
`;
}
