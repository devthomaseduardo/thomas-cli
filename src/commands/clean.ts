import type { Command } from "commander";
import type { CommandContext } from "../types.js";
import { log } from "../lib/logger.js";
import { run } from "../lib/run.js";

/**
 * Behavior-identical to the original monolith clean script.
 * No confirmation (parity with v1.0). Subcommands land in PR 2.
 */
export function registerClean(program: Command, ctx: CommandContext): void {
  program
    .command("clean")
    .description("Limpeza segura (caches de package managers + docker prune)")
    .action(async () => {
      log.step("Limpando caches seguros...");
      await run(
        "bash",
        [
          "-lc",
          `
npm cache clean --force 2>/dev/null || true
yarn cache clean 2>/dev/null || true
pnpm store prune 2>/dev/null || true
docker container prune -f
docker image prune -f
docker builder prune -f
echo "Limpeza segura concluída."
`,
        ],
        { opts: ctx.opts },
      );
    });
}
