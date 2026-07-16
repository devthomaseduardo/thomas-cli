import chalk from "chalk";
import type { GlobalOpts } from "../types.js";

let verbose = false;

export function setVerbose(value: boolean): void {
  verbose = value;
}

export function applyOpts(opts: GlobalOpts): void {
  setVerbose(opts.verbose);
}

export const log = {
  info(msg: string): void {
    console.log(msg);
  },
  ok(msg: string): void {
    console.log(chalk.green(`✔ ${msg}`));
  },
  warn(msg: string): void {
    console.log(chalk.yellow(`⚠ ${msg}`));
  },
  err(msg: string): void {
    console.error(chalk.red(`✖ ${msg}`));
  },
  step(msg: string): void {
    console.log(chalk.cyan(`→ ${msg}`));
  },
  debug(msg: string): void {
    if (verbose) console.log(chalk.gray(`[debug] ${msg}`));
  },
  deprecation(oldCmd: string, newCmd: string): void {
    console.log(
      chalk.yellow(
        `⚠ "${oldCmd}" está deprecado. Use "${newCmd}" (ainda funciona nesta versão).`,
      ),
    );
  },
};
