import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { formatFindings, runDiagnostics } from "../src/lib/diagnose.ts";
import type { SystemSnapshot } from "../src/lib/system-info.ts";

function baseSnapshot(over: Partial<SystemSnapshot> = {}): SystemSnapshot {
  return {
    loadAvg: [0.5, 0.4, 0.3],
    cpuCount: 8,
    mem: {
      totalGb: 16,
      freeGb: 8,
      usedGb: 8,
      usedPercent: 50,
    },
    disk: {
      path: "/",
      size: "500G",
      used: "100G",
      avail: "400G",
      usePercent: 20,
    },
    swap: { totalMb: 0, usedMb: 0, freeMb: 0, active: false },
    docker: {
      available: true,
      version: "Docker version x",
      running: 2,
      exited: 0,
      total: 2,
    },
    topProcesses: [],
    ...over,
  };
}

describe("runDiagnostics", () => {
  const noLive = { liveDockerDf: false };

  it("returns empty when healthy", async () => {
    const findings = await runDiagnostics(baseSnapshot(), noLive);
    assert.equal(findings.filter((f) => f.severity !== "info").length, 0);
  });

  it("flags high disk usage", async () => {
    const findings = await runDiagnostics(
      baseSnapshot({
        disk: {
          path: "/",
          size: "100G",
          used: "92G",
          avail: "8G",
          usePercent: 92,
        },
      }),
      noLive,
    );
    assert.ok(findings.some((f) => f.title.toLowerCase().includes("disco")));
  });

  it("flags docker down", async () => {
    const findings = await runDiagnostics(
      baseSnapshot({
        docker: {
          available: false,
          running: 0,
          exited: 0,
          total: 0,
          error: "cannot connect",
        },
      }),
      noLive,
    );
    assert.ok(findings.some((f) => f.severity === "critical"));
  });
});

describe("formatFindings", () => {
  it("shows healthy message when empty", () => {
    const text = formatFindings([]);
    assert.match(text, /Nenhum problema/);
  });
});
