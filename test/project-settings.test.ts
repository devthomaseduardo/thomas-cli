import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  needsInstall,
  resolveProjectSettings,
  splitCommand,
} from "../src/lib/project-settings.ts";
import type { Project, ThomasConfig } from "../src/types.ts";
import { getDefaults } from "../src/config/defaults.ts";

describe("splitCommand", () => {
  it("splits install command", () => {
    assert.deepEqual(splitCommand("pnpm install"), {
      cmd: "pnpm",
      args: ["install"],
    });
  });
});

describe("needsInstall", () => {
  it("true when package.json without node_modules", () => {
    const dir = mkdtempSync(join(tmpdir(), "thomas-proj-"));
    writeFileSync(join(dir, "package.json"), '{"name":"x"}');
    assert.equal(needsInstall(dir), true);
  });

  it("false when node_modules exists", () => {
    const dir = mkdtempSync(join(tmpdir(), "thomas-proj-"));
    writeFileSync(join(dir, "package.json"), '{"name":"x"}');
    mkdirSync(join(dir, "node_modules"));
    assert.equal(needsInstall(dir), false);
  });
});

describe("resolveProjectSettings", () => {
  it("uses manifest overrides", () => {
    const config: ThomasConfig = getDefaults();
    const project: Project = {
      name: "demo",
      path: "/tmp/demo",
      aliases: [],
      manifest: {
        dev: "pnpm dev",
        url: "http://localhost:5173",
        infra: ["postgres", "redis"],
        browser: true,
      },
    };
    const s = resolveProjectSettings(project, config);
    assert.equal(s.dev, "pnpm dev");
    assert.equal(s.url, "http://localhost:5173");
    assert.deepEqual(s.infra, ["postgres", "redis"]);
  });
});
