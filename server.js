import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(fileURLToPath(new URL("./dist/", import.meta.url)));
const INDEX = resolve(ROOT, "index.html");
const PORT = Number.parseInt(process.env.PORT || "10000", 10);
const HOST = "0.0.0.0";

const MIME = {
  ".avif": "image/avif",
  ".css": "text/css; charset=utf-8",
  ".gif": "image/gif",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2"
};

function send(res, status, body, type = "text/plain; charset=utf-8", headers = {}) {
  res.writeHead(status, {
    "Content-Type": type,
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    ...headers
  });
  res.end(body);
}

const server = createServer(async (req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    send(res, 405, "Method Not Allowed", "text/plain; charset=utf-8", { Allow: "GET, HEAD" });
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url || "/", "http://localhost").pathname);
  } catch {
    send(res, 400, "Bad Request");
    return;
  }

  if (pathname === "/healthz") {
    try {
      const indexInfo = await stat(INDEX);
      if (!indexInfo.isFile()) throw new Error("Build index is not a file");
    } catch {
      send(res, 503, JSON.stringify({ status: "unavailable", service: "cash-zone", reason: "build_missing" }), "application/json; charset=utf-8", {
        "Cache-Control": "no-store"
      });
      return;
    }
    send(res, 200, JSON.stringify({ status: "ok", service: "cash-zone" }), "application/json; charset=utf-8", {
      "Cache-Control": "no-store"
    });
    return;
  }

  let target = resolve(ROOT, `.${pathname}`);
  if (target !== ROOT && !target.startsWith(ROOT + sep)) {
    send(res, 400, "Bad Request");
    return;
  }

  try {
    const info = await stat(target);
    if (!info.isFile()) throw new Error("Not a file");
  } catch {
    // Client-side routes fall back to Vite's built index. Missing asset paths
    // stay 404 so browsers do not receive HTML in place of JavaScript/CSS.
    if (extname(pathname)) {
      send(res, 404, "Not Found");
      return;
    }
    target = INDEX;
  }

  try {
    const body = await readFile(target);
    const isHashedAsset = pathname.startsWith("/assets/");
    send(res, 200, req.method === "HEAD" ? "" : body, MIME[extname(target).toLowerCase()] || "application/octet-stream", {
      "Cache-Control": isHashedAsset ? "public, max-age=31536000, immutable" : "no-cache",
      "Content-Length": String(body.length)
    });
  } catch {
    send(res, 503, "Application build is unavailable. Run npm run build before starting the server.");
  }
});

if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
  throw new Error("PORT must be a valid TCP port.");
}

server.listen(PORT, HOST, () => {
  process.stdout.write(`CASH ZONE listening on ${HOST}:${PORT}\n`);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 5000).unref();
  });
}
