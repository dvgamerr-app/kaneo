import { createHash } from "node:crypto";
import { expect, it } from "bun:test";
import { inlineScriptHashes, renderCsp } from "./render-csp.mjs";

const hashOf = (body) =>
  `'sha256-${createHash("sha256").update(body).digest("base64")}'`;

it("hashes inline scripts and skips external and empty ones", () => {
  const html = `<script>one()</script>
    <script type="importmap">{"imports":{}}</script>
    <script type="module" crossorigin src="/assets/index.js"></script>
    <script></script>`;

  expect(inlineScriptHashes(html)).toEqual([
    hashOf("one()"),
    hashOf('{"imports":{}}'),
  ]);
});

it("hashes a CRLF script the way a browser reads it", () => {
  expect(inlineScriptHashes("<script>a();\r\nb();</script>")).toEqual([
    hashOf("a();\nb();"),
  ]);
});

it("fills the placeholder and refuses a config without one", () => {
  expect(
    renderCsp("script-src 'self' __KANEO_INLINE_SCRIPT_HASHES__;", [
      "'a'",
      "'b'",
    ]),
  ).toBe("script-src 'self' 'a' 'b';");
  expect(() => renderCsp("script-src 'self';", [])).toThrow();
});
