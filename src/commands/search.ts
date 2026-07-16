import type { Command } from "commander";
import type { CommandContext } from "../types.js";
import { rankMatches } from "../lib/fuzzy.js";
import { log } from "../lib/logger.js";
import { loadRegistry } from "../registry/index.js";

export function registerSearch(program: Command, ctx: CommandContext): void {
  program
    .command("search")
    .argument("[query]", "filtro opcional (nome/alias)")
    .description("Lista projetos do workspace")
    .action(async (query?: string) => {
      const registry = loadRegistry(ctx.config);
      let projects = registry.projects;

      if (query && query.trim()) {
        const ranked = rankMatches(
          query.trim(),
          projects,
          (p) => p.name,
          (p) => p.aliases,
        );
        projects = ranked.map((r) => r.item);
        if (projects.length === 0) {
          log.warn(`Nenhum projeto bate com "${query}"`);
          process.exitCode = 3;
          return;
        }
      }

      if (projects.length === 0) {
        log.warn("Nenhum projeto encontrado nos roots configurados.");
        log.info("Edite ~/.config/thomas/config.yml ou aliases.yml");
        return;
      }

      // Simple table
      const nameW = Math.max(4, ...projects.map((p) => p.name.length));
      const aliasW = Math.max(
        7,
        ...projects.map((p) => (p.aliases.join(", ") || "-").length),
      );

      console.log(
        `${"NAME".padEnd(nameW)}  ${"ALIASES".padEnd(aliasW)}  MANIFEST  PATH`,
      );
      console.log(
        `${"-".repeat(nameW)}  ${"-".repeat(aliasW)}  --------  ----`,
      );

      for (const p of projects) {
        const als = p.aliases.join(", ") || "-";
        const man = p.manifest ? "yes" : "no";
        console.log(
          `${p.name.padEnd(nameW)}  ${als.padEnd(aliasW)}  ${man.padEnd(8)}  ${p.path}`,
        );
      }

      log.info("");
      log.info(`${projects.length} projeto(s)`);
    });
}
