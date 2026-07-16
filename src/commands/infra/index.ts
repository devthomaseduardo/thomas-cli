import type { Command } from "commander";
import type { CommandContext } from "../../types.js";
import { registerInfraDown } from "./down.js";
import { registerInfraLogs } from "./logs.js";
import { registerInfraRestart } from "./restart.js";
import { registerInfraStatus } from "./status.js";
import { registerInfraUp } from "./up.js";

export function registerInfra(program: Command, ctx: CommandContext): void {
  const infra = program
    .command("infra")
    .description("Infraestrutura Docker compartilhada (compose)");

  registerInfraUp(infra, ctx);
  registerInfraDown(infra, ctx);
  registerInfraRestart(infra, ctx);
  registerInfraLogs(infra, ctx);
  registerInfraStatus(infra, ctx);
}
