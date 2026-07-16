import type { Command } from "commander";
import type { CommandContext } from "../types.js";
import { formatFindings, runDiagnostics } from "../lib/diagnose.js";
import { collectSystemSnapshot } from "../lib/system-info.js";
import { log } from "../lib/logger.js";

export function registerDiagnose(program: Command, _ctx: CommandContext): void {
  program
    .command("diagnose")
    .description("Detecta problemas comuns e sugere comandos")
    .action(async () => {
      log.step("Diagnosticando workstation...");
      const snapshot = await collectSystemSnapshot();
      const findings = await runDiagnostics(snapshot);
      console.log(formatFindings(findings));

      const critical = findings.filter((f) => f.severity === "critical").length;
      if (critical > 0) process.exitCode = 1;
    });
}
