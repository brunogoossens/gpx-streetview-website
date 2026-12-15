// Website of GPX Street View Flythrough: the static files in public/, plus the
// blog and sitemap.xml, rendered per request from blog-src/posts/ so that each
// post appears on its own date. No dependencies: Node's standard library only.

import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { loadPosts, published, renderIndex, renderPost, renderSitemap } from "./blog.js";

const ROOT = fileURLToPath(new URL(".", import.meta.url));
const PUBLIC = join(ROOT, "public");
const PORT = Number(process.env.PORT) || 8004;
const HOST = process.env.HOST || "127.0.0.1";

// Read once at start; a deploy restarts the app. Which posts show is decided
// per request, by date.
const posts = loadPosts(join(ROOT, "blog-src", "posts"));

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".webp": "image/webp",
  ".mp4": "video/mp4",
};

function send(req, res, status, type, body, headers = {}) {
  res.writeHead(status, { "Content-Type": type, "Content-Length": Buffer.byteLength(body), ...headers });
  res.end(req.method === "HEAD" ? undefined : body);
}

const notFound = (req, res) => send(req, res, 404, "text/plain; charset=utf-8", "Not found\n");

// HTML and the sitemap change when a post comes out, so browsers check again.
const page = (req, res, body, type = TYPES[".html"]) => send(req, res, 200, type, body, { "Cache-Control": "no-cache" });

async function serveFile(req, res, path) {
  const file = normalize(join(PUBLIC, path));
  if (file !== PUBLIC && !file.startsWith(PUBLIC + sep)) return notFound(req, res);
  let info;
  try {
    info = await stat(file);
    if (info.isDirectory()) {
      if (!path.endsWith("/")) return send(req, res, 301, "text/plain", "", { Location: path + "/" });
      return serveFile(req, res, path + "index.html");
    }
  } catch {
    return notFound(req, res);
  }

  const etag = `"${info.size.toString(36)}-${info.mtimeMs.toString(36)}"`;
  const type = TYPES[extname(file).toLowerCase()] || "application/octet-stream";
  const headers = {
    "Content-Type": type,
    ETag: etag,
    "Last-Modified": info.mtime.toUTCString(),
    "Cache-Control": type.startsWith("text/html") ? "no-cache" : "public, max-age=86400",
    "Accept-Ranges": "bytes",
  };
  if (req.headers["if-none-match"] === etag) {
    res.writeHead(304, headers);
    return res.end();
  }

  // Ranges, so Safari plays the demo videos.
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || "");
  if (range && (range[1] || range[2])) {
    let start = range[1] ? Number(range[1]) : info.size - Number(range[2]);
    let end = range[1] && range[2] ? Number(range[2]) : info.size - 1;
    start = Math.max(0, start);
    end = Math.min(end, info.size - 1);
    if (start > end) {
      res.writeHead(416, { "Content-Range": `bytes */${info.size}` });
      return res.end();
    }
    res.writeHead(206, { ...headers, "Content-Range": `bytes ${start}-${end}/${info.size}`, "Content-Length": end - start + 1 });
    if (req.method === "HEAD") return res.end();
    return createReadStream(file, { start, end }).pipe(res);
  }

  res.writeHead(200, { ...headers, "Content-Length": info.size });
  if (req.method === "HEAD") return res.end();
  createReadStream(file).pipe(res);
}

const server = createServer(async (req, res) => {
  try {
    if (req.method !== "GET" && req.method !== "HEAD") {
      return send(req, res, 405, "text/plain; charset=utf-8", "Method not allowed\n", { Allow: "GET, HEAD" });
    }
    let path;
    try {
      path = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
    } catch {
      return notFound(req, res);
    }
    if (path.includes("\0")) return notFound(req, res);

    if (path === "/health") return send(req, res, 200, TYPES[".json"], JSON.stringify({ ok: true, posts: published(posts).length }) + "\n", { "Cache-Control": "no-store" });
    if (path === "/sitemap.xml") return page(req, res, renderSitemap(published(posts)), TYPES[".xml"]);
    if (path === "/blog") return send(req, res, 301, "text/plain", "", { Location: "/blog/" });
    if (path === "/blog/" || path === "/blog/index.html") return page(req, res, renderIndex(published(posts)));

    const post = /^\/blog\/([a-z0-9-]+)\.html$/.exec(path);
    if (post) {
      const found = published(posts).find((p) => p.slug === post[1]);
      return found ? page(req, res, renderPost(found)) : notFound(req, res);
    }

    return await serveFile(req, res, path);
  } catch (err) {
    console.error(req.method, req.url, err);
    if (!res.headersSent) send(req, res, 500, "text/plain; charset=utf-8", "Server error\n");
    else res.destroy();
  }
});

server.listen(PORT, HOST, () => {
  const live = published(posts);
  const next = posts.filter((p) => !live.includes(p)).at(-1);
  console.log(
    `GPX Street View website on http://${HOST}:${PORT} — ${live.length} posts live` +
      (next ? `, next: ${next.slug} on ${next.date}` : "")
  );
});
