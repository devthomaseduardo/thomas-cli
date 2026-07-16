import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { deepMerge, normalizeConfig } from "../src/config/schema.ts";
import { getDefaults } from "../src/config/defaults.ts";

describe("deepMerge", () => {
  it("later layers win", () => {
    const merged = deepMerge(
      { a: 1, nested: { x: 1, y: 1 } },
      { nested: { y: 2 } },
      { a: 3 },
    );
    assert.equal(merged.a, 3);
    assert.deepEqual(merged.nested, { x: 1, y: 2 });
  });

  it("arrays replace rather than concat", () => {
    const merged = deepMerge({ roots: ["a"] }, { roots: ["b", "c"] });
    assert.deepEqual(merged.roots, ["b", "c"]);
  });
});

describe("normalizeConfig", () => {
  it("expands paths and fills defaults", () => {
    const { config } = normalizeConfig(
      {
        workspaceRoot: "~/workspace",
        editor: "code",
      },
      getDefaults(),
    );
    assert.ok(config.workspaceRoot.includes("workspace"));
    assert.equal(config.editor, "code");
    assert.ok(config.roots.length >= 1);
  });

  it("reports unknown keys", () => {
    const { unknownKeys } = normalizeConfig({ foo: 1, editor: "code" });
    assert.ok(unknownKeys.includes("foo"));
  });
});
