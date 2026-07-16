export interface GlobalOpts {
  yes: boolean;
  dryRun: boolean;
  verbose: boolean;
}

export interface ScanConfig {
  maxDepth: number;
  followSymlinks: boolean;
  packageJsonOnly: boolean;
  ignore: string[];
}

export interface InfraConfig {
  dir: string;
  composeFile?: string;
}

export interface ThomasConfig {
  workspaceRoot: string;
  roots: string[];
  infra: InfraConfig;
  editor: string;
  browser: boolean;
  packageManager: "auto" | "pnpm" | "npm" | "yarn" | "bun";
  confirmDestructive: boolean;
  scan: ScanConfig;
  aliasesFile: string;
}

export interface ProjectManifest {
  name?: string;
  editor?: string;
  dev?: string;
  url?: string;
  infra?: string[];
  install?: string;
  browser?: boolean;
  cwd?: string;
  envFile?: string;
}

export interface ProjectDetected {
  packageManager?: string;
  hasDockerCompose?: boolean;
  scripts?: string[];
}

export interface Project {
  name: string;
  path: string;
  aliases: string[];
  manifest?: ProjectManifest;
  detected?: ProjectDetected;
}

export interface CommandContext {
  config: ThomasConfig;
  opts: GlobalOpts;
}

export type ExitCode = 0 | 1 | 2 | 3 | 4;
