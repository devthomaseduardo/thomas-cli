import type { ScanConfig, ThomasConfig } from "../types.js";
import { expandPath } from "./paths.js";
import { getDefaults } from "./defaults.js";

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function asString(v: unknown, fallback: string): string {
  return typeof v === "string" ? v : fallback;
}

function asBoolean(v: unknown, fallback: boolean): boolean {
  return typeof v === "boolean" ? v : fallback;
}

function asNumber(v: unknown, fallback: number): number {
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}

function asStringArray(v: unknown, fallback: string[]): string[] {
  if (!Array.isArray(v)) return fallback;
  return v.filter((x): x is string => typeof x === "string");
}

/**
 * Hand-rolled normalization of a partial config object into ThomasConfig.
 * Unknown keys are ignored (optionally listed for verbose callers).
 */
export function normalizeConfig(
  raw: unknown,
  base: ThomasConfig = getDefaults(),
): { config: ThomasConfig; unknownKeys: string[] } {
  const unknownKeys: string[] = [];
  if (!isRecord(raw)) {
    return { config: base, unknownKeys };
  }

  const known = new Set([
    "workspaceRoot",
    "roots",
    "infra",
    "editor",
    "browser",
    "packageManager",
    "confirmDestructive",
    "scan",
    "aliasesFile",
  ]);
  for (const k of Object.keys(raw)) {
    if (!known.has(k)) unknownKeys.push(k);
  }

  let infra = base.infra;
  if (isRecord(raw.infra)) {
    const composeFile =
      typeof raw.infra.composeFile === "string"
        ? raw.infra.composeFile
        : base.infra.composeFile;
    infra = {
      dir: expandPath(asString(raw.infra.dir, base.infra.dir)),
      ...(composeFile !== undefined ? { composeFile } : {}),
    };
  }

  let scan: ScanConfig = base.scan;
  if (isRecord(raw.scan)) {
    scan = {
      maxDepth: asNumber(raw.scan.maxDepth, base.scan.maxDepth),
      followSymlinks: asBoolean(raw.scan.followSymlinks, base.scan.followSymlinks),
      packageJsonOnly: asBoolean(
        raw.scan.packageJsonOnly,
        base.scan.packageJsonOnly,
      ),
      ignore: asStringArray(raw.scan.ignore, base.scan.ignore),
    };
  }

  const pmRaw = asString(raw.packageManager, base.packageManager);
  const packageManager = (
    ["auto", "pnpm", "npm", "yarn", "bun"] as const
  ).includes(pmRaw as ThomasConfig["packageManager"])
    ? (pmRaw as ThomasConfig["packageManager"])
    : base.packageManager;

  const config: ThomasConfig = {
    workspaceRoot: expandPath(asString(raw.workspaceRoot, base.workspaceRoot)),
    roots: asStringArray(raw.roots, base.roots).map(expandPath),
    infra,
    editor: asString(raw.editor, base.editor),
    browser: asBoolean(raw.browser, base.browser),
    packageManager,
    confirmDestructive: asBoolean(
      raw.confirmDestructive,
      base.confirmDestructive,
    ),
    scan,
    aliasesFile: expandPath(asString(raw.aliasesFile, base.aliasesFile)),
  };

  return { config, unknownKeys };
}

/** Deep-merge partial plain objects (arrays replace, not concat). */
export function deepMerge<T extends Record<string, unknown>>(
  ...parts: Array<Partial<T> | Record<string, unknown> | undefined>
): T {
  const result: Record<string, unknown> = {};
  for (const part of parts) {
    if (!part) continue;
    for (const [key, value] of Object.entries(part)) {
      if (value === undefined) continue;
      const existing = result[key];
      if (
        isRecord(existing) &&
        isRecord(value) &&
        !Array.isArray(existing) &&
        !Array.isArray(value)
      ) {
        result[key] = deepMerge(
          existing as Record<string, unknown>,
          value as Record<string, unknown>,
        );
      } else {
        result[key] = value;
      }
    }
  }
  return result as T;
}
