import type { Command } from "commander";
import type { CommandContext } from "../types.js";
import { log } from "../lib/logger.js";
import { run } from "../lib/run.js";

/** Legacy doctor — still works; prefer `thomas diagnose`. */
export function registerDoctor(program: Command, ctx: CommandContext): void {
  program
    .command("doctor")
    .description("[deprecado] Use: thomas diagnose — ainda funciona")
    .action(async () => {
      log.deprecation("thomas doctor", "thomas diagnose");
      log.info("Thomas Workstation Doctor");
      log.info("");

      await run("docker", ["--version"], { opts: ctx.opts });
      await run("docker", ["compose", "version"], { opts: ctx.opts });

      log.info("");
      await run("docker", ["ps"], { opts: ctx.opts });

      log.info("");
      await run("df", ["-h", "/"], { opts: ctx.opts });

      log.info("");
      await run("free", ["-h"], { opts: ctx.opts });
    });
}
