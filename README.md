# GPX Street View Flythrough — Website

Static landing page for the GPX Street View Flythrough Chrome extension,
live at [gpx-street-viewer.codemountain.be](https://gpx-street-viewer.codemountain.be/).

There is no build step: the files in this repository are served as-is.

## Deploy

The site is served by Caddy on the `vimexx` server, straight from a git
checkout of this repository at `/home/bruno/projects/gpx-street-view`.

1. Commit and push your changes to `master`:

   ```sh
   git push origin master
   ```

2. Pull them on the server and rebuild the blog:

   ```sh
   ssh vimexx 'cd /home/bruno/projects/gpx-street-view && git pull && python3 scripts/build_blog.py'
   ```

Changes are live immediately; Caddy does not need to be reloaded.

3. Check the site:

   ```sh
   curl -I https://gpx-street-viewer.codemountain.be/
   ```

## Server configuration

The site block in `/etc/caddy/Caddyfile`:

```
gpx-street-viewer.codemountain.be {
	root * /home/bruno/projects/gpx-street-view
	file_server {
		hide .git .gitignore README.md blog-src scripts
	}
}
```

`hide` keeps the `.git` folder, this README, the blog sources (with posts
that aren't published yet) and the build script from being served publicly.
After editing the Caddyfile, reload Caddy with `sudo systemctl reload caddy`.

## Blog

Blog posts are written in `blog-src/posts/<slug>.html`: a header with the
title, publish date and other fields, then the article body. Images go in
`blog/images/`.

`scripts/build_blog.py` turns them into `blog/index.html`, `blog/<slug>.html`
and `sitemap.xml`. Those files are generated and git-ignored: don't edit them.
A post only appears from its `date` on (Europe/Brussels time), so posts can
be scheduled ahead.

Preview locally, as if it were a given day:

```sh
python3 scripts/build_blog.py --today 2027-01-05
```

On the server, cron rebuilds the blog every night at 00:05, so scheduled
posts go live without a deploy (`crontab -l` as `bruno`):

```
5 0 * * * cd /home/bruno/projects/gpx-street-view && /usr/bin/python3 scripts/build_blog.py >> /home/bruno/gpx-blog-build.log 2>&1
```

If you add a page outside the blog, add it to `STATIC_PAGES` in
`scripts/build_blog.py`, which writes `sitemap.xml`.
