import type { Command } from "commander";
import type { CommandContext } from "../types.js";
import { compose } from "../lib/docker.js";
import { log } from "../lib/logger.js";

/** Deprecated top-level docker infra commands → infra.* with warning. */
export function registerLegacyInfra(program: Command, ctx: CommandContext): void {
  program
    .command("up")
    .description("[deprecado] Use: thomas infra up")
    .argument("[services...]", "serviços opcionais")
    .action(async (services: string[]) => {
      log.deprecation("thomas up", "thomas infra up");
      log.step("Subindo infraestrutura...");
      await compose(ctx.config.infra, ["up", "-d", ...services], ctx.opts);
    });

  program
    .command("down")
    .description("[deprecado] Use: thomas infra down")
    .action(async () => {
      log.deprecation("thomas down", "thomas infra down");
      log.step("Derrubando infraestrutura...");
      await compose(ctx.config.infra, ["down"], ctx.opts);
    });

  program
    .command("restart")
    .description("[deprecado] Use: thomas infra restart")
    .argument("[services...]", "serviços opcionais")
    .action(async (services: string[]) => {
      log.deprecation("thomas restart", "thomas infra restart");
      log.step("Reiniciando infraestrutura...");
      await compose(ctx.config.infra, ["restart", ...services], ctx.opts);
    });

  program
    .command("logs")
    .description("[deprecado] Use: thomas infra logs")
    .argument("[services...]", "serviços opcionais")
    .action(async (services: string[]) => {
      log.deprecation("thomas logs", "thomas infra logs");
      await compose(ctx.config.infra, ["logs", "-f", ...services], ctx.opts);
    });
}
