import type { Command } from "commander";
import type { CommandContext } from "../../types.js";
import { compose } from "../../lib/docker.js";
import { log } from "../../lib/logger.js";

export function registerInfraUp(parent: Command, ctx: CommandContext): void {
  parent
    .command("up")
    .description("Sobe a infraestrutura Docker (compose)")
    .argument("[services...]", "serviços opcionais (postgres redis pgadmin mailpit)")
    .action(async (services: string[]) => {
      log.step("Subindo infraestrutura...");
      const args = ["up", "-d", ...services];
      await compose(ctx.config.infra, args, ctx.opts);
      log.ok("Infraestrutura no ar");
    });
}
