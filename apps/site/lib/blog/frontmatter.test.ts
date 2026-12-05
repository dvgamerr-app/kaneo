import assert from "node:assert/strict";
import test from "node:test";
import { parseFrontmatter } from "./frontmatter";

for (const newline of ["\n", "\r\n"]) {
  test(`parses frontmatter with ${JSON.stringify(newline)} line endings`, () => {
    const source = [
      "---",
      'title: "Example"',
      "published: true",
      "---",
      "Body",
    ].join(newline);
    assert.deepEqual(parseFrontmatter(source, "example.md"), {
      data: { title: "Example", published: true },
      content: "Body",
    });
    assert.throws(
      () => parseFrontmatter("Body", "example.md"),
      /frontmatter block/,
    );
  });
}
