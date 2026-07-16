import type { SystemSnapshot } from "./system-info.js";
import { runCapture } from "./run.js";

export type FindingSeverity = "critical" | "warn" | "info";

export interface Finding {
  severity: FindingSeverity;
  title: string;
  detail: string;
  suggestion?: string;
}

export interface DiagnoseOptions {
  /** Query live `docker system df` for reclaimable space (default true). */
  liveDockerDf?: boolean;
}

export async function runDiagnostics(
  snapshot: SystemSnapshot,
  options: DiagnoseOptions = {},
): Promise<Finding[]> {
  const liveDockerDf = options.liveDockerDf !== false;
  const findings: Finding[] = [];

  // Disk
  if (snapshot.disk.usePercent >= 95) {
    findings.push({
      severity: "critical",
      title: "Disco quase cheio",
      detail: `/ está com ${snapshot.disk.usePercent}% usado (${snapshot.disk.avail} livres)`,
      suggestion: "thomas clean  # ou liberar espaço manualmente",
    });
  } else if (snapshot.disk.usePercent >= 85) {
    findings.push({
      severity: "warn",
      title: "Disco com pouco espaço",
      detail: `/ está com ${snapshot.disk.usePercent}% usado (${snapshot.disk.avail} livres)`,
      suggestion: "thomas clean",
    });
  }

  // Memory
  if (snapshot.mem.usedPercent >= 90) {
    findings.push({
      severity: "critical",
      title: "RAM quase esgotada",
      detail: `${snapshot.mem.usedPercent.toFixed(0)}% em uso (${snapshot.mem.freeGb.toFixed(1)} GB livres)`,
      suggestion: "thomas system  # veja processos pesados",
    });
  } else if (snapshot.mem.usedPercent >= 80) {
    findings.push({
      severity: "warn",
      title: "RAM alta",
      detail: `${snapshot.mem.usedPercent.toFixed(0)}% em uso`,
      suggestion: "thomas system",
    });
  }

  // Swap
  if (snapshot.swap.active && snapshot.swap.usedMb > 200) {
    findings.push({
      severity: "warn",
      title: "Swap ativa",
      detail: `${snapshot.swap.usedMb.toFixed(0)} MB de swap em uso — máquina pode parecer lenta`,
      suggestion: "feche apps pesados ou thomas system",
    });
  }

  // Load
  const load1 = snapshot.loadAvg[0] ?? 0;
  if (load1 > snapshot.cpuCount * 2) {
    findings.push({
      severity: "warn",
      title: "Load alta",
      detail: `load 1m = ${load1.toFixed(2)} com ${snapshot.cpuCount} cores`,
      suggestion: "thomas system",
    });
  }

  // Temperature
  if (snapshot.temperatureC !== undefined && snapshot.temperatureC >= 90) {
    findings.push({
      severity: "critical",
      title: "CPU quente",
      detail: `${snapshot.temperatureC.toFixed(0)}°C`,
      suggestion: "verifique ventilação / processos em CPU",
    });
  } else if (
    snapshot.temperatureC !== undefined &&
    snapshot.temperatureC >= 80
  ) {
    findings.push({
      severity: "warn",
      title: "CPU aquecida",
      detail: `${snapshot.temperatureC.toFixed(0)}°C`,
    });
  }

  // Docker
  if (!snapshot.docker.available) {
    findings.push({
      severity: "critical",
      title: "Docker indisponível",
      detail: snapshot.docker.error ?? "não foi possível falar com o daemon",
      suggestion: "inicie o serviço docker (ex.: sudo systemctl start docker)",
    });
  } else {
    if (snapshot.docker.exited >= 3) {
      findings.push({
        severity: "warn",
        title: "Vários containers parados",
        detail: `${snapshot.docker.exited} exited/created · ${snapshot.docker.running} running`,
        suggestion: "thomas clean  # ou docker container prune",
      });
    }

    if (liveDockerDf) {
      // check builder/cache with docker system df if available
      const df = await runCapture("docker", ["system", "df"], {
        reject: false,
      });
      if (df.exitCode === 0 && df.stdout.trim()) {
        for (const line of df.stdout.split("\n")) {
          if (!/Build Cache|Images|Containers/i.test(line)) continue;
          const reclaimMatch = /(\d+(?:\.\d+)?)\s*GB/i.exec(line);
          if (reclaimMatch) {
            const gb = Number.parseFloat(reclaimMatch[1] ?? "0");
            if (gb >= 5) {
              findings.push({
                severity: "warn",
                title: "Docker com bastante espaço recuperável",
                detail: line.trim(),
                suggestion: "thomas clean",
              });
              break;
            }
          }
        }
      }
    }
  }

  // Heavy processes (mem > 5% listed)
  const heavy = snapshot.topProcesses.filter((p) => {
    const m = Number.parseFloat(p.mem);
    return Number.isFinite(m) && m >= 8;
  });
  if (heavy.length > 0) {
    const top = heavy[0]!;
    const cmd =
      top.command.length > 50 ? `${top.command.slice(0, 47)}...` : top.command;
    findings.push({
      severity: "info",
      title: "Processo pesado em memória",
      detail: `${top.mem}% · pid ${top.pid} · ${cmd}`,
      suggestion: "thomas system",
    });
  }

  return findings;
}

export function formatFindings(findings: Finding[]): string {
  if (findings.length === 0) {
    return [
      "Diagnóstico",
      "",
      "✔ Nenhum problema relevante encontrado.",
      "  Máquina parece saudável.",
    ].join("\n");
  }

  const lines: string[] = ["Diagnóstico", "", "Problemas encontrados", ""];
  for (const f of findings) {
    const icon =
      f.severity === "critical" ? "✖" : f.severity === "warn" ? "⚠" : "ℹ";
    lines.push(`${icon} ${f.title}`);
    lines.push(`  ${f.detail}`);
    if (f.suggestion) {
      lines.push(`  Sugestão: ${f.suggestion}`);
    }
    lines.push("");
  }
  return lines.join("\n").trimEnd();
}
