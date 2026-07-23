import { Command } from "commander";
import { createContext } from "./context.js";
import {
  ensureConfig,
  globalOptsFromEnvAndFlags,
  loadMachineConfig,
  warnMissingRoots,
} from "./config/load.js";
import { registerClean } from "./commands/clean.js";
import { registerDiagnose } from "./commands/diagnose.js";
import { registerDoctor } from "./commands/doctor.js";
import { registerInfra } from "./commands/infra/index.js";
import { registerLegacyInfra } from "./commands/legacy-infra.js";
import { registerMem } from "./commands/mem.js";
import { registerNew } from "./commands/new.js";
import { registerOpen } from "./commands/open.js";
import { registerPs } from "./commands/ps.js";
import { registerSearch } from "./commands/search.js";
import { registerStart } from "./commands/start.js";
import { registerSystem } from "./commands/system.js";

import { appsCommand } from "./commands/apps.js";
import { pdfCommand } from "./commands/pdf.js";
import { workspaceCommand } from "./commands/workspace.js";
import { portsCommand } from "./commands/ports.js";
import { dbCommand } from "./commands/db.js";
import { gitCommand } from "./commands/git.js";
import { envCommand } from "./commands/env.js";
import { readmeCommand } from "./commands/readme.js";

import { applyOpts, log } from "./lib/logger.js";
import { exitCodeFromError, formatError, ThomasError } from "./lib/errors.js";
import type { CommandContext } from "./types.js";

export function buildProgram(): Command {
  const program = new Command();

  program
    .name("thomas")
    .description("Thomas Workstation CLI")
    .version("1.2.0")
    .option("-y, --yes", "pula confirmações", false)
    .option("--dry-run", "loga comandos sem executar", false)
    .option("--verbose", "logs de debug", false);

  let ctx: CommandContext | undefined;

  program.hook("preAction", () => {
    if (ctx) return;
    ensureConfig();
    const opts = globalOptsFromEnvAndFlags(program.opts());
    applyOpts(opts);
    const config = loadMachineConfig();
    warnMissingRoots(config);
    ctx = createContext(config, opts);
  });

  const getCtx = (): CommandContext => {
    if (!ctx) {
      ensureConfig();
      const opts = globalOptsFromEnvAndFlags(program.opts());
      applyOpts(opts);
      const config = loadMachineConfig();
      ctx = createContext(config, opts);
    }
    return ctx;
  };

  const ctxProxy = new Proxy({} as CommandContext, {
    get(_target, prop, receiver) {
      return Reflect.get(getCtx(), prop, receiver);
    },
  });

  registerOpen(program, ctxProxy);
  registerSearch(program, ctxProxy);
  registerStart(program, ctxProxy);
  registerInfra(program, ctxProxy);
  registerLegacyInfra(program, ctxProxy);
  registerPs(program, ctxProxy);
  registerSystem(program, ctxProxy);
  registerDiagnose(program, ctxProxy);
  registerClean(program, ctxProxy);
  registerDoctor(program, ctxProxy);
  registerMem(program, ctxProxy);
  registerNew(program, ctxProxy);

  // New modules
  program.addCommand(appsCommand);
  program.addCommand(pdfCommand);
  program.addCommand(workspaceCommand);
  program.addCommand(portsCommand);
  program.addCommand(dbCommand);
  program.addCommand(gitCommand);
  program.addCommand(envCommand);
  program.addCommand(readmeCommand);

  return program;
}

export async function runCli(argv: string[] = process.argv): Promise<void> {
  const program = buildProgram();
  try {
    await program.parseAsync(argv);
  } catch (err) {
    log.err(formatError(err));
    process.exitCode = exitCodeFromError(err);
    if (!(err instanceof ThomasError) && err instanceof Error && err.stack) {
      log.debug(err.stack);
    }
  }
}
