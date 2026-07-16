import type { Project, ThomasConfig } from "../types.js";
import { ThomasError } from "../lib/errors.js";
import { rankMatches } from "../lib/fuzzy.js";
import { loadAliases } from "./aliases.js";
import { scanProjects } from "./scan.js";

export interface Registry {
  projects: Project[];
  aliases: Map<string, string>;
}

export function loadRegistry(config: ThomasConfig): Registry {
  const aliases = loadAliases(config.aliasesFile);
  const projects = scanProjects(config, aliases);
  return { projects, aliases };
}

/**
 * Resolve a query to a single Project.
 * Order: exact alias → exact name → fuzzy rank.
 */
export function resolveProject(
  query: string,
  registry: Registry,
): Project {
  const q = query.trim();
  if (!q) {
    throw new ThomasError("Nome de projeto vazio.", 2, "Use: thomas open <nome>");
  }

  const qLower = q.toLowerCase();

  // Exact alias
  const aliasPath = registry.aliases.get(qLower);
  if (aliasPath) {
    const byPath = registry.projects.find((p) => p.path === aliasPath);
    if (byPath) return byPath;
    // Alias path not in scan — synthesize
    return {
      name: qLower,
      path: aliasPath,
      aliases: [qLower],
    };
  }

  // Exact name (case-insensitive)
  const exact = registry.projects.filter(
    (p) => p.name.toLowerCase() === qLower,
  );
  if (exact.length === 1) return exact[0]!;
  if (exact.length > 1) {
    const list = exact.map((p) => `  - ${p.name}  ${p.path}`).join("\n");
    throw new ThomasError(
      `Vários projetos com o nome "${q}":\n${list}`,
      3,
      "Use um path/alias mais específico",
    );
  }

  // Fuzzy
  const ranked = rankMatches(
    q,
    registry.projects,
    (p) => p.name,
    (p) => p.aliases,
  );

  if (ranked.length === 0) {
    throw new ThomasError(
      `Projeto não encontrado: "${q}"`,
      3,
      "thomas search",
    );
  }

  const best = ranked[0]!;
  const second = ranked[1];
  // Clear winner if exact/alias/prefix high score or clearly above second
  if (
    best.kind === "exact" ||
    best.kind === "alias" ||
    (best.kind === "prefix" && (!second || best.score - second.score > 50)) ||
    (second && best.score - second.score >= 100) ||
    ranked.length === 1
  ) {
    return best.item;
  }

  // Ambiguous
  const list = ranked
    .slice(0, 8)
    .map((r) => `  - ${r.item.name}  ${r.item.path}  (${r.kind})`)
    .join("\n");
  throw new ThomasError(
    `Vários matches para "${q}":\n${list}`,
    3,
    "Seja mais específico ou use um alias",
  );
}
