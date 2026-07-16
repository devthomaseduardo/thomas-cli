import type { Command } from "commander";
import type { CommandContext } from "../types.js";
import {
  collectSystemSnapshot,
  formatSystemReport,
} from "../lib/system-info.js";
import { log } from "../lib/logger.js";

export function registerSystem(program: Command, _ctx: CommandContext): void {
  program
    .command("system")
    .description("Visão geral da máquina (CPU, RAM, disco, Docker, processos)")
    .action(async () => {
      log.step("Coletando status do sistema...");
      const snapshot = await collectSystemSnapshot();
      console.log(formatSystemReport(snapshot));
    });
}
