import { execa } from "execa";

export async function run(
  command: string,
  args: string[] = [],
  cwd?: string
) {
  const options = {
    stdio: "inherit" as const,
    ...(cwd ? { cwd } : {})
  };

  return execa(command, args, options);
}


export async function runApp(
  command: string,
  args: string[] = []
) {
  return run(command, args);
}