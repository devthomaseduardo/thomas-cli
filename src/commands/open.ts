import type { Command } from "commander";
import type { CommandContext } from "../types.js";
import { openInEditor } from "../lib/editor.js";
import { log } from "../lib/logger.js";
import { loadRegistry, resolveProject } from "../registry/index.js";

export function registerOpen(program: Command, ctx: CommandContext): void {
  program
    .command("open")
    .argument("<name>", "nome ou alias do projeto")
    .description("Abre um projeto no editor")
    .action(async (name: string) => {
      const registry = loadRegistry(ctx.config);
      const project = resolveProject(name, registry);
      log.step(`Abrindo ${project.name} (${project.path})`);
      await openInEditor(project.path, ctx.config.editor, ctx.opts);
      log.ok(`Aberto: ${project.path}`);
    });
}
