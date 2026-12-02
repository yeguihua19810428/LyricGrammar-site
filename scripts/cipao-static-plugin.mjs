import { createReadStream, existsSync, statSync } from "node:fs";
import { cpSync, mkdirSync } from "node:fs";
import { extname, join, normalize, sep } from "node:path";

/** Playable files copied into public/ for production. Docs stay in apps/cipao. */
const PLAYABLE = ["index.html", "game.js", "vocab.js", "classifications.js"];

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".png": "image/png",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
};

export function copyCipaoPublic(root) {
  const src = join(root, "apps/cipao");
  const dest = join(root, "public/cipao");
  mkdirSync(dest, { recursive: true });
  for (const file of PLAYABLE) {
    cpSync(join(src, file), join(dest, file));
  }
}

/**
 * 词泡 stays in apps/cipao. Dev serves that folder at /cipao/* before TanStack
 * (the public-file list is scanned too early to see a copy made in configureServer).
 * Build copies the playable files into public/cipao so the static host can serve them.
 * public/cipao is gitignored.
 */
export function cipaoStaticPlugin() {
  return {
    name: "english-is-fun:cipao-static",
    configResolved(config) {
      copyCipaoPublic(config.root);
    },
    configureServer(server) {
      const root = join(server.config.root, "apps/cipao");
      const rootWithSep = root.endsWith(sep) ? root : root + sep;
      server.middlewares.use((req, res, next) => {
        const method = (req.method ?? "GET").toUpperCase();
        if (method !== "GET" && method !== "HEAD") return next();
        const pathname = decodeURIComponent((req.url ?? "").split("?")[0] ?? "");
        if (!pathname.startsWith("/cipao/")) return next();
        const rel = pathname.slice("/cipao/".length);
        if (!rel || rel.includes("\0")) return next();
        const file = normalize(join(root, rel));
        if (file !== root && !file.startsWith(rootWithSep)) return next();
        if (!existsSync(file) || !statSync(file).isFile()) {
          if (rel.startsWith("img/")) {
            res.statusCode = 404;
            res.setHeader("content-type", "text/plain; charset=utf-8");
            res.end("not found");
            return;
          }
          return next();
        }
        const stat = statSync(file);
        res.statusCode = 200;
        res.setHeader("content-type", TYPES[extname(file)] ?? "application/octet-stream");
        res.setHeader("content-length", String(stat.size));
        res.setHeader("cache-control", "no-cache");
        if (method === "HEAD") {
          res.end();
          return;
        }
        createReadStream(file).pipe(res);
      });
    },
  };
}
