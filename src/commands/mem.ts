import type { Command } from "commander";
import type { CommandContext } from "../types.js";
import { log } from "../lib/logger.js";
import { run } from "../lib/run.js";

/** Legacy mem — still works; prefer `thomas system`. */
export function registerMem(program: Command, ctx: CommandContext): void {
  program
    .command("mem")
    .description("[deprecado] Use: thomas system — ainda funciona")
    .action(async () => {
      log.deprecation("thomas mem", "thomas system");
      log.info("Memória");
      await run("free", ["-h"], { opts: ctx.opts });

      log.info("\nProcessos mais pesados");
      await run("bash", ["-lc", "ps aux --sort=-%mem | head -15"], {
        opts: ctx.opts,
      });
    });
}
