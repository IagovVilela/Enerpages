import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Public/preview SSR uses @puckeditor/core/rsc. If Text/Picture/Button live in a
 * "use client" module, Puck passes puck.renderDropZone (a function) across the
 * RSC boundary and the page aborts with a flight digest (seen on silene-rego).
 * Keep primitives server-compatible, same pattern as blocks.tsx.
 */
describe("primitives RSC safety", () => {
  it("não marca primitives.tsx como client module", () => {
    const source = readFileSync(resolve(process.cwd(), "src/puck/primitives.tsx"), "utf8");
    expect(source.trimStart().startsWith('"use client"')).toBe(false);
    expect(source.trimStart().startsWith("'use client'")).toBe(false);
    expect(source).toContain("ActionAnchor");
    expect(source).not.toContain("usePage");
  });
});
