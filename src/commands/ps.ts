import type { Command } from "commander";
import type { CommandContext } from "../types.js";
import { dockerPs } from "../lib/docker.js";

/** Host-wide docker ps — NOT a deprecation alias of infra status. */
export function registerPs(program: Command, ctx: CommandContext): void {
  program
    .command("ps")
    .description("Lista containers do host (docker ps)")
    .action(async () => {
      await dockerPs(ctx.opts);
    });
}
