import type { Command } from "commander";
import type { CommandContext } from "../../types.js";
import { compose } from "../../lib/docker.js";
import { log } from "../../lib/logger.js";

export function registerInfraRestart(parent: Command, ctx: CommandContext): void {
  parent
    .command("restart")
    .description("Reinicia serviços da infraestrutura")
    .argument("[services...]", "serviços opcionais")
    .action(async (services: string[]) => {
      log.step("Reiniciando infraestrutura...");
      await compose(ctx.config.infra, ["restart", ...services], ctx.opts);
      log.ok("Reinício solicitado");
    });
}
