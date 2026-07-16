import { execa } from "execa";
import type { GlobalOpts } from "../types.js";
import { log } from "./logger.js";

export interface RunOptions {
  cwd?: string;
  opts?: GlobalOpts;
  env?: NodeJS.ProcessEnv;
  /** When true, reject on non-zero exit (default true). */
  reject?: boolean;
}

export async function run(
  command: string,
  args: string[] = [],
  options: RunOptions = {},
): Promise<{ exitCode: number }> {
  const { cwd, opts, env, reject = true } = options;
  const dryRun = opts?.dryRun === true;
  const verbose = opts?.verbose === true;

  if (verbose || dryRun) {
    const prefix = dryRun ? "[dry-run]" : "[run]";
    log.debug(
      `${prefix} ${command} ${args.join(" ")}${cwd ? ` (cwd=${cwd})` : ""}`,
    );
  }

  if (dryRun) {
    console.log(`[dry-run] ${command} ${args.join(" ")}`);
    return { exitCode: 0 };
  }

  const result = await execa(command, args, {
    ...(cwd !== undefined ? { cwd } : {}),
    stdio: "inherit",
    env: env ? { ...process.env, ...env } : process.env,
    reject,
  });
  return { exitCode: result.exitCode ?? 0 };
}

export async function runCapture(
  command: string,
  args: string[] = [],
  options: RunOptions = {},
): Promise<{ stdout: string; stderr: string; exitCode: number }> {
  const { cwd, opts, env, reject = false } = options;
  const dryRun = opts?.dryRun === true;

  if (dryRun) {
    log.debug(`[dry-run] ${command} ${args.join(" ")}`);
    return { stdout: "", stderr: "", exitCode: 0 };
  }

  const result = await execa(command, args, {
    ...(cwd !== undefined ? { cwd } : {}),
    env: env ? { ...process.env, ...env } : process.env,
    reject,
    all: true,
  });

  return {
    stdout: result.stdout ?? "",
    stderr: result.stderr ?? "",
    exitCode: result.exitCode ?? 0,
  };
}
