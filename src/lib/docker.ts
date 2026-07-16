import type { GlobalOpts, InfraConfig } from "../types.js";
import { run, type RunOptions } from "./run.js";

function withOpts(opts?: GlobalOpts): RunOptions {
  return opts !== undefined ? { opts } : {};
}

export async function dockerPs(opts?: GlobalOpts): Promise<void> {
  await run("docker", ["ps"], withOpts(opts));
}

export async function compose(
  infra: InfraConfig,
  args: string[],
  opts?: GlobalOpts,
): Promise<void> {
  const composeArgs = ["compose"];
  if (infra.composeFile) {
    composeArgs.push("-f", infra.composeFile);
  }
  composeArgs.push(...args);
  await run("docker", composeArgs, {
    cwd: infra.dir,
    ...withOpts(opts),
  });
}
