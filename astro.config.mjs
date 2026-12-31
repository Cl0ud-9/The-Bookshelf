// @ts-check
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { defineConfig } from "astro/config";
import { libraryAssets } from "./integrations/library-assets.mjs";
import { securityHeaders } from "./integrations/security-headers.mjs";
import { serviceWorker } from "./integrations/service-worker.mjs";

// A cover drawn again keeps its file name, and browsers and the service worker kept showing the old one. Cover addresses
// carry this mark of everything a cover is drawn from, so a change to the design is a new address
const drawn = ["pipeline/covers.py", "pipeline/library.py", "data/cover-scenes.json", "data/cover-icons.json", "data/cover-art.json",
  ...readdirSync("data/covers").sort().map((name) => `data/covers/${name}`)];
const covers = drawn.reduce((hash, file) => {
  const data = readFileSync(file);
  return hash.update(file.endsWith(".png") ? data : data.toString("utf-8").replace(/\r\n/g, "\n"));
}, createHash("sha1")).digest("hex").slice(0, 8);

// The site is static: every page is built ahead of time. Pages keep the addresses they have always had
// (books.html, book-dracula.html), so links shared over the years still work.
export default defineConfig({
  site: process.env.SITE_URL || "https://the-bookshelf.cl0ud-9.workers.dev",
  build: { format: "file", assets: "_astro" },
  // Keep the spaces between inline elements as they are written (Astro 7 strips them by default, which ran words
  // together where a link or an icon meets text)
  compressHTML: true,
  devToolbar: { enabled: false },
  // the licences of every library bundled into the site's scripts, published with them
  vite: { define: { __COVERS__: JSON.stringify(covers) }, build: { license: { fileName: "third-party-licenses.md" } } },
  integrations: [libraryAssets(), serviceWorker(), securityHeaders()],
});
