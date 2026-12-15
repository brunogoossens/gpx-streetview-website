# GPX Street View Flythrough — Website

Landing page and blog of the GPX Street View Flythrough Chrome extension,
live at [gpx-street-viewer.codemountain.be](https://gpx-street-viewer.codemountain.be/).

A small Node.js app (`server.js`, no dependencies, no build step) serves the
files in `public/` and renders the blog and `sitemap.xml` per request.

```
public/            static site: index.html, privacy.html, mobile/, images, blog/blog.css, blog/images/
blog-src/posts/    blog posts, each with a publish date
blog.js            renders the blog pages and sitemap.xml
server.js          the web server (port 8004)
deploy/            systemd unit, Caddy block, one-time install script
deploy.sh          deploy from your machine
```

## Run locally

```sh
npm run dev                                  # http://127.0.0.1:8004, restarts on changes
BLOG_TODAY=2027-01-05 npm run dev            # see the blog as it will be on that day
```

Needs Node 22 or later.

## Blog

Each post is a file `blog-src/posts/<slug>.html`, served at
`/blog/<slug>.html`. It starts with a header, followed by the article body:

```html
<!--
title: Tip 3: Set the pace of your flythrough
date: 2027-01-05
label: Tip
summary: One line for the blog overview.
description: The meta description for search engines.
image: images/tips/settings.jpg
cta: Text in the "Add to Chrome" box at the end.
-->
<p>The article…</p>
```

Images go in `public/blog/images/`. A post is shown from its `date` on
(Europe/Brussels time): until then it has no page, isn't on the blog overview
and isn't in the sitemap. So posts can be scheduled ahead and appear on their
own, without a deploy.

## Deploy

```sh
./deploy.sh
```

It pushes `master`, pulls on the server, checks that the app starts, restarts
the `gpx-street-view` service and calls `/health`.

## Server

The app runs on the `vimexx` VPS as the systemd service `gpx-street-view`
(user `bruno`, `/home/bruno/projects/gpx-street-view`, `127.0.0.1:8004`).
Caddy proxies `gpx-street-viewer.codemountain.be` to it and handles HTTPS and
compression; see `deploy/Caddyfile`.

First installation, or the switch from the old static Caddy site:

```sh
ssh -t vimexx 'cd ~/projects/gpx-street-view && git pull && sudo bash deploy/install.sh'
```

That installs and starts the service, replaces the site block in
`/etc/caddy/Caddyfile` (keeping a backup) and reloads Caddy.

Logs: `journalctl -u gpx-street-view`.

If you add a page outside the blog, add it to `STATIC_PAGES` in `blog.js`,
which writes `sitemap.xml`.
