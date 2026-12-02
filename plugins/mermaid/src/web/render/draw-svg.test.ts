import { describe, expect, it } from "vite-plus/test";
import { tokens } from "../nimbus/tokens.js";
import { drawSvg } from "./draw-svg.js";

const light = tokens.light as Record<string, unknown>;

function parse(svg: string) {
  const host = document.createElement("div");
  host.innerHTML = svg;
  return host.querySelector("svg");
}

describe("drawSvg", () => {
  it("draws a flowchart with Ondine and keeps its theme hooks", async () => {
    const svg = parse(
      await drawSvg("flowchart LR\n  A --> B", light, "t-1", 600),
    );

    expect(svg?.classList.contains("ondine")).toBe(true);
    expect(svg?.outerHTML).toContain("--ondine-fg");
    expect(svg?.querySelectorAll("g.ondine-node[data-id]")).toHaveLength(2);
    expect(svg?.querySelector("g.ondine-edge")).not.toBeNull();
  });

  it("draws the diagram types nimbus draws itself in its own skin", async () => {
    const svg = parse(
      await drawSvg('pie\n  "a": 2\n  "b": 1', light, "t-2", 600),
    );

    expect(svg?.classList.contains("ondine")).toBe(false);
    expect(svg?.querySelectorAll("g.pie-slice")).toHaveLength(2);
    expect(svg?.querySelector("metadata")).not.toBeNull();
  });

  it("draws sequence, class, state and ER diagrams", async () => {
    for (const source of [
      "sequenceDiagram\n  A->>B: hi",
      "classDiagram\n  A <|-- B",
      "stateDiagram-v2\n  [*] --> A",
      "erDiagram\n  A ||--o{ B : has",
    ]) {
      expect(parse(await drawSvg(source, light, "t-3", 600))).not.toBeNull();
    }
  });

  it("rejects a broken diagram", async () => {
    await expect(
      drawSvg("flowchart LR\n  A --> --> B [", light, "t-4", 600),
    ).rejects.toThrow();
  });

  it("drops markup that would run script", async () => {
    const svg = await drawSvg(
      'flowchart LR\n  A["<img src=x onerror=alert(1)>"] --> B',
      light,
      "t-5",
      600,
    );

    expect(svg).not.toMatch(/<img|onerror=/i);
  });

  it("ignores zero-width characters copied along with the source", async () => {
    const source = "​flowchart LR\n  A --> B";
    const svg = parse(await drawSvg(source, light, "t-6", 600));
    expect(svg?.classList.contains("ondine")).toBe(true);
  });

  it("draws a DBML schema pasted into a mermaid block", async () => {
    const source = "Table users {\n  id int [pk]\n}";
    const svg = parse(await drawSvg(source, light, "t-7", 600));
    expect(svg?.getAttribute("aria-roledescription")).toBe("dbml");
  });
});
