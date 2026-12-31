// The Content-Security-Policy's list of scripts, written into dist/_headers once the pages are built: a page may run the
// site's own script files and the few short ones written into the pages (each named by its hash), and nothing else, so a
// script slipped into a page or a book does not run. public/_headers holds the rest of the policy.
import { createHash } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT = /<script\b([^>]*)>([\s\S]*?)<\/script>/g;
const DATA = /\btype="application\/(ld\+)?json"/;

export function securityHeaders() {
  return {
    name: "security-headers",
    hooks: {
      "astro:build:done": async ({ dir, logger }) => {
        const root = fileURLToPath(dir);
        const hashes = new Set();
        let accounts = "";
        let counting = false;
        for (const name of await readdir(root, { recursive: true })) {
          if (!name.endsWith(".html")) continue;
          const page = await readFile(join(root, name), "utf8");
          counting ||= page.includes("data-goatcounter=");
          for (const [, attributes, code] of page.matchAll(SCRIPT)) {
            if (/\bsrc=/.test(attributes) || DATA.test(attributes)) continue;
            // a browser hashes what it parsed, where every line ends in a bare newline
            const text = code.replace(/\r\n?/g, "\n");
            hashes.add(`'sha256-${createHash("sha256").update(text).digest("base64")}'`);
            accounts ||= text.match(/window\.bookshelfAccounts=(\{.*?\});/)?.[1] || "";
          }
        }
        // there are only a few (the first script of a page, in its variants). Many more would mean something from the
        // books' data had got into a script, and allowing it by hash would defeat the point
        if (hashes.size > 8) throw new Error(`${hashes.size} different inline scripts in the pages: expected a handful`);
        const file = join(root, "_headers");
        let headers = await readFile(file, "utf8");
        headers = headers.replace("script-src 'self'", `script-src 'self' ${[...hashes].sort().join(" ")}`);
        // the visit counter's addresses, only when it is turned on
        if (!counting) headers = headers.replace(/ https:\/\/gc\.zgo\.at| https:\/\/\*\.goatcounter\.com/g, "");
        if (accounts) {
          // signing in (only when accounts are set up) loads Google's sign-in helper and talks to Firebase
          const { authDomain, appCheckKey, emulator } = JSON.parse(accounts);
          if (appCheckKey) {
            headers = headers
              .replace("script-src 'self'", "script-src 'self' https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/")
              .replace("connect-src 'self'", "connect-src 'self' https://www.google.com/recaptcha/ https://content-firebaseappcheck.googleapis.com")
              .replace("frame-src 'self'", "frame-src 'self' https://www.google.com/recaptcha/");
          }
          if (emulator) {
            // local testing against Firebase's emulators, never a published build
            headers = headers
              .replace("connect-src 'self'", `connect-src 'self' http://${emulator}:9099 http://${emulator}:8080 ws://${emulator}:8080`)
              .replace("frame-src 'self'", `frame-src 'self' http://${emulator}:9099`);
          }
          headers = headers
            .replace("script-src 'self'", "script-src 'self' https://apis.google.com")
            .replace("connect-src 'self'", "connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com")
            .replace("frame-src 'self'", `frame-src 'self' https://${authDomain}`);
        }
        const long = headers.split("\n").find((line) => line.length > 2000);
        if (long) throw new Error("a line of _headers is over Cloudflare's 2000 characters");
        await writeFile(file, headers);
        logger.info(`${hashes.size} inline scripts allowed by hash`);
      },
    },
  };
}
