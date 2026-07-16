import type { Command } from "commander";
import type { CommandContext } from "../../types.js";
import { compose } from "../../lib/docker.js";
import { log } from "../../lib/logger.js";

export function registerInfraLogs(parent: Command, ctx: CommandContext): void {
  parent
    .command("logs")
    .description("Logs da infraestrutura (compose)")
    .option("-f, --follow", "seguir logs", true)
    .argument("[services...]", "filtrar por serviços")
    .action(async (services: string[], options: { follow?: boolean }) => {
      log.step("Logs da infraestrutura...");
      const args = ["logs"];
      if (options.follow !== false) args.push("-f");
      args.push(...services);
      await compose(ctx.config.infra, args, ctx.opts);
    });
}
