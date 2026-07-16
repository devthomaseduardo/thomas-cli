import { readFileSync, readdirSync, existsSync } from "node:fs";
import { cpus, freemem, loadavg, totalmem } from "node:os";
import { runCapture } from "./run.js";

export interface MemInfo {
  totalGb: number;
  freeGb: number;
  usedGb: number;
  usedPercent: number;
  rawFree?: string;
}

export interface DiskInfo {
  path: string;
  size: string;
  used: string;
  avail: string;
  usePercent: number;
  raw?: string;
}

export interface SwapInfo {
  totalMb: number;
  usedMb: number;
  freeMb: number;
  active: boolean;
}

export interface ProcessRow {
  user: string;
  pid: string;
  cpu: string;
  mem: string;
  command: string;
}

export interface DockerInfo {
  available: boolean;
  version?: string;
  running: number;
  exited: number;
  total: number;
  error?: string;
}

export interface SystemSnapshot {
  hostname?: string;
  loadAvg: number[];
  cpuCount: number;
  cpuModel?: string;
  mem: MemInfo;
  disk: DiskInfo;
  swap: SwapInfo;
  temperatureC?: number;
  docker: DockerInfo;
  topProcesses: ProcessRow[];
}

function parseFreeHuman(stdout: string): MemInfo {
  // Prefer /proc and os module for numbers; free -h for display
  const total = totalmem();
  const free = freemem();
  const used = total - free;
  const mem: MemInfo = {
    totalGb: total / 1024 ** 3,
    freeGb: free / 1024 ** 3,
    usedGb: used / 1024 ** 3,
    usedPercent: total > 0 ? (used / total) * 100 : 0,
  };
  const raw = stdout.trim();
  if (raw) mem.rawFree = raw;
  return mem;
}

function parseDf(stdout: string): DiskInfo {
  const lines = stdout.trim().split("\n").filter(Boolean);
  // Filesystem Size Used Avail Use% Mounted
  const data = lines[lines.length - 1] ?? "";
  const parts = data.split(/\s+/);
  const useStr = parts[4] ?? "0%";
  const usePercent = Number.parseInt(useStr.replace("%", ""), 10) || 0;
  const disk: DiskInfo = {
    path: parts[5] ?? "/",
    size: parts[1] ?? "?",
    used: parts[2] ?? "?",
    avail: parts[3] ?? "?",
    usePercent,
  };
  const raw = stdout.trim();
  if (raw) disk.raw = raw;
  return disk;
}

function parseSwapFromFree(stdout: string): SwapInfo {
  const line = stdout
    .split("\n")
    .find((l) => l.toLowerCase().startsWith("swap:"));
  if (!line) {
    return { totalMb: 0, usedMb: 0, freeMb: 0, active: false };
  }
  // Swap: total used free — values may be like 2.0Gi or 0B
  const parts = line.trim().split(/\s+/);
  const toMb = (s: string | undefined): number => {
    if (!s || s === "0" || s === "0B") return 0;
    const m = /^([\d.]+)([KMGTPE]i?|B)?$/i.exec(s);
    if (!m) return 0;
    const n = Number.parseFloat(m[1] ?? "0");
    const u = (m[2] ?? "B").toUpperCase();
    if (u.startsWith("G")) return n * 1024;
    if (u.startsWith("T")) return n * 1024 * 1024;
    if (u.startsWith("M")) return n;
    if (u.startsWith("K")) return n / 1024;
    return n / (1024 * 1024);
  };
  const totalMb = toMb(parts[1]);
  const usedMb = toMb(parts[2]);
  const freeMb = toMb(parts[3]);
  return {
    totalMb,
    usedMb,
    freeMb,
    active: usedMb > 1,
  };
}

function readThermalC(): number | undefined {
  const base = "/sys/class/thermal";
  if (!existsSync(base)) return undefined;
  try {
    const zones = readdirSync(base).filter((z) => z.startsWith("thermal_zone"));
    const temps: number[] = [];
    for (const z of zones) {
      const p = `${base}/${z}/temp`;
      if (!existsSync(p)) continue;
      const raw = Number.parseInt(readFileSync(p, "utf8").trim(), 10);
      if (!Number.isFinite(raw)) continue;
      // millidegree C
      const c = raw > 1000 ? raw / 1000 : raw;
      if (c > 0 && c < 150) temps.push(c);
    }
    if (temps.length === 0) return undefined;
    return Math.max(...temps);
  } catch {
    return undefined;
  }
}

function parseTopPs(stdout: string): ProcessRow[] {
  const lines = stdout.trim().split("\n").slice(1); // skip header
  const rows: ProcessRow[] = [];
  for (const line of lines) {
    const parts = line.trim().split(/\s+/);
    if (parts.length < 11) continue;
    rows.push({
      user: parts[0] ?? "",
      pid: parts[1] ?? "",
      cpu: parts[2] ?? "",
      mem: parts[3] ?? "",
      command: parts.slice(10).join(" "),
    });
  }
  return rows;
}

async function dockerInfo(): Promise<DockerInfo> {
  const version = await runCapture("docker", ["--version"], { reject: false });
  if (version.exitCode !== 0) {
    return {
      available: false,
      running: 0,
      exited: 0,
      total: 0,
      error: version.stderr || version.stdout || "docker indisponível",
    };
  }

  const psAll = await runCapture(
    "docker",
    ["ps", "-a", "--format", "{{.Status}}"],
    { reject: false },
  );

  if (psAll.exitCode !== 0) {
    return {
      available: true,
      version: version.stdout.trim(),
      running: 0,
      exited: 0,
      total: 0,
      error: psAll.stderr || "falha ao listar containers",
    };
  }

  const statuses = psAll.stdout
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
  let running = 0;
  let exited = 0;
  for (const s of statuses) {
    if (s.startsWith("Up")) running++;
    else if (s.startsWith("Exited") || s.startsWith("Created")) exited++;
  }

  return {
    available: true,
    version: version.stdout.trim(),
    running,
    exited,
    total: statuses.length,
  };
}

export async function collectSystemSnapshot(): Promise<SystemSnapshot> {
  const freeOut = await runCapture("free", ["-h"], { reject: false });
  const dfOut = await runCapture("df", ["-h", "/"], { reject: false });
  const psOut = await runCapture(
    "bash",
    ["-lc", "ps aux --sort=-%mem | head -12"],
    { reject: false },
  );

  const cpuList = cpus();
  const snapshot: SystemSnapshot = {
    loadAvg: loadavg(),
    cpuCount: cpuList.length,
    mem: parseFreeHuman(freeOut.stdout),
    disk: parseDf(dfOut.stdout),
    swap: parseSwapFromFree(freeOut.stdout),
    docker: await dockerInfo(),
    topProcesses: parseTopPs(psOut.stdout),
  };

  if (cpuList[0]?.model) snapshot.cpuModel = cpuList[0].model;
  const temp = readThermalC();
  if (temp !== undefined) snapshot.temperatureC = temp;

  return snapshot;
}

export function formatGb(n: number): string {
  return `${n.toFixed(1)} GB`;
}

export function formatSystemReport(s: SystemSnapshot): string {
  const lines: string[] = [];
  lines.push("Thomas System");
  lines.push("");
  lines.push(`CPU`);
  lines.push(
    `  cores    ${s.cpuCount}${s.cpuModel ? `  (${s.cpuModel.trim()})` : ""}`,
  );
  lines.push(
    `  load     ${s.loadAvg.map((n) => n.toFixed(2)).join("  ")}  (1m 5m 15m)`,
  );
  if (s.temperatureC !== undefined) {
    lines.push(`  temp     ${s.temperatureC.toFixed(0)}°C`);
  }
  lines.push("");
  lines.push(`RAM`);
  lines.push(
    `  ${formatGb(s.mem.usedGb)} / ${formatGb(s.mem.totalGb)}  (${s.mem.usedPercent.toFixed(0)}% used)`,
  );
  lines.push(`  free     ${formatGb(s.mem.freeGb)}`);
  lines.push("");
  lines.push(`Swap`);
  if (s.swap.totalMb <= 0) {
    lines.push(`  none / inactive`);
  } else {
    lines.push(
      `  ${s.swap.usedMb.toFixed(0)} MB used / ${s.swap.totalMb.toFixed(0)} MB total${s.swap.active ? "  (active)" : ""}`,
    );
  }
  lines.push("");
  lines.push(`Disco (/)`);
  lines.push(
    `  ${s.disk.used} / ${s.disk.size}  (${s.disk.usePercent}% used, ${s.disk.avail} free)`,
  );
  lines.push("");
  lines.push(`Docker`);
  if (!s.docker.available) {
    lines.push(`  unavailable  ${s.docker.error ?? ""}`.trimEnd());
  } else {
    lines.push(
      `  ${s.docker.running} running · ${s.docker.exited} stopped/exited · ${s.docker.total} total`,
    );
    if (s.docker.version) lines.push(`  ${s.docker.version}`);
  }
  lines.push("");
  lines.push(`Top processos (mem)`);
  for (const p of s.topProcesses.slice(0, 10)) {
    const cmd =
      p.command.length > 60 ? `${p.command.slice(0, 57)}...` : p.command;
    lines.push(
      `  ${p.mem.padStart(5)}%  pid ${p.pid.padEnd(7)}  ${cmd}`,
    );
  }
  return lines.join("\n");
}
