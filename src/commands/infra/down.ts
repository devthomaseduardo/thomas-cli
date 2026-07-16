import type { Command } from "commander";
import type { CommandContext } from "../../types.js";
import { compose } from "../../lib/docker.js";
import { log } from "../../lib/logger.js";

export function registerInfraDown(parent: Command, ctx: CommandContext): void {
  parent
    .command("down")
    .description("Derruba a infraestrutura Docker")
    .action(async () => {
      log.step("Derrubando infraestrutura...");
      await compose(ctx.config.infra, ["down"], ctx.opts);
      log.ok("Infraestrutura derrubada");
    });
}
