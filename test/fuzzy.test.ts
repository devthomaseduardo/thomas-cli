import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { levenshtein, rankMatches, scoreMatch } from "../src/lib/fuzzy.ts";

describe("levenshtein", () => {
  it("returns 0 for equal strings", () => {
    assert.equal(levenshtein("abc", "abc"), 0);
  });

  it("counts single edits", () => {
    assert.equal(levenshtein("kit", "sit"), 1);
  });
});

describe("scoreMatch", () => {
  it("prefers exact name", () => {
    const m = scoreMatch("portfolio", "portfolio", []);
    assert.ok(m);
    assert.equal(m!.kind, "exact");
    assert.ok(m!.score >= 1000);
  });

  it("matches alias", () => {
    const m = scoreMatch("cli", "thomas-cli", ["cli"]);
    assert.ok(m);
    assert.equal(m!.kind, "alias");
  });

  it("matches prefix", () => {
    const m = scoreMatch("tero", "teron-ai", []);
    assert.ok(m);
    assert.equal(m!.kind, "prefix");
  });
});

describe("rankMatches", () => {
  const items = [
    { name: "teron-ai", aliases: ["teron"] },
    { name: "teron-studio", aliases: ["studio"] },
    { name: "portfolio-professional", aliases: ["portfolio"] },
  ];

  it("ranks alias highest for portfolio", () => {
    const ranked = rankMatches(
      "portfolio",
      items,
      (i) => i.name,
      (i) => i.aliases,
    );
    assert.ok(ranked.length >= 1);
    assert.equal(ranked[0]!.item.name, "portfolio-professional");
  });
});
