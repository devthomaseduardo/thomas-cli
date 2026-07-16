import type { Command } from "commander";
import type { CommandContext } from "../../types.js";
import { compose, dockerPs } from "../../lib/docker.js";
import { log } from "../../lib/logger.js";

export function registerInfraStatus(parent: Command, ctx: CommandContext): void {
  parent
    .command("status")
    .description("Status da infra (compose). Use --all para docker ps no host")
    .option("--all", "listar todos os containers do host (docker ps)", false)
    .action(async (options: { all?: boolean }) => {
      if (options.all) {
        log.step("Containers do host (docker ps)...");
        await dockerPs(ctx.opts);
        return;
      }
      log.step("Status da infraestrutura (compose)...");
      await compose(ctx.config.infra, ["ps"], ctx.opts);
    });
}
