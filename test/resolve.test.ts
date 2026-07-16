import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { resolveProject, type Registry } from "../src/registry/resolve.ts";
import type { Project } from "../src/types.ts";
import { ThomasError } from "../src/lib/errors.ts";

function makeRegistry(projects: Project[], aliases: [string, string][] = []): Registry {
  return {
    projects,
    aliases: new Map(aliases),
  };
}

describe("resolveProject", () => {
  const projects: Project[] = [
    {
      name: "portfolio-professional",
      path: "/home/t/workspace/personal/portfolio-professional",
      aliases: ["portfolio"],
    },
    {
      name: "teron-ai",
      path: "/home/t/workspace/personal/teron-ai",
      aliases: ["teron"],
    },
    {
      name: "thomas-cli",
      path: "/home/t/workspace/personal/thomas-cli",
      aliases: ["cli"],
    },
  ];

  it("resolves exact alias", () => {
    const reg = makeRegistry(projects, [
      ["portfolio", projects[0]!.path],
      ["teron", projects[1]!.path],
      ["cli", projects[2]!.path],
    ]);
    const p = resolveProject("portfolio", reg);
    assert.equal(p.name, "portfolio-professional");
  });

  it("resolves exact name", () => {
    const reg = makeRegistry(projects);
    const p = resolveProject("teron-ai", reg);
    assert.equal(p.path, projects[1]!.path);
  });

  it("throws exit 3 when not found", () => {
    const reg = makeRegistry(projects);
    assert.throws(
      () => resolveProject("does-not-exist-xyz", reg),
      (err: unknown) => err instanceof ThomasError && err.exitCode === 3,
    );
  });

  it("fuzzy-resolves clear prefix", () => {
    const reg = makeRegistry(projects);
    const p = resolveProject("thomas-c", reg);
    assert.equal(p.name, "thomas-cli");
  });
});
