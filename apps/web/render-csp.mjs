// Fills the inline-script hashes of the built index.html into the nginx CSP.
// Usage: node render-csp.mjs <index.html> <nginx.conf>
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const PLACEHOLDER = "__KANEO_INLINE_SCRIPT_HASHES__";

export function inlineScriptHashes(html) {
  const hashes = [];
  for (const [, attributes, body] of html.matchAll(
    /<script\b([^>]*)>([\s\S]*?)<\/script>/g,
  )) {
    if (/\bsrc\s*=/.test(attributes) || body.trim() === "") continue;
    // Browsers turn CRLF and lone CR into LF before they hash an inline script.
    const text = body.replace(/\r\n?/g, "\n");
    const digest = createHash("sha256").update(text).digest("base64");
    hashes.push(`'sha256-${digest}'`);
  }
  return hashes;
}

export function renderCsp(config, hashes) {
  if (!config.includes(PLACEHOLDER)) {
    throw new Error(`${PLACEHOLDER} not found in the nginx config`);
  }
  return config.replaceAll(PLACEHOLDER, hashes.join(" "));
}

if (import.meta.main) {
  const [htmlPath, confPath] = process.argv.slice(2);
  const hashes = inlineScriptHashes(readFileSync(htmlPath, "utf8"));
  writeFileSync(confPath, renderCsp(readFileSync(confPath, "utf8"), hashes));
  console.log(
    `CSP: ${hashes.length} inline script hash(es) written to ${confPath}`,
  );
}
