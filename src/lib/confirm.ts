import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import type { GlobalOpts } from "../types.js";
import { ThomasError } from "./errors.js";

/**
 * Ask yes/no. Honors opts.yes. Aborts on non-TTY without --yes.
 */
export async function confirm(
  question: string,
  opts: GlobalOpts,
  defaultYes = false,
): Promise<boolean> {
  if (opts.yes) return true;

  if (!input.isTTY || !output.isTTY) {
    throw new ThomasError(
      "Confirmação necessária, mas não há TTY. Use --yes para pular.",
      4,
    );
  }

  const rl = createInterface({ input, output });
  try {
    const suffix = defaultYes ? " [Y/n] " : " [y/N] ";
    const answer = (await rl.question(`${question}${suffix}`)).trim().toLowerCase();
    if (answer === "") return defaultYes;
    return answer === "y" || answer === "yes" || answer === "s" || answer === "sim";
  } finally {
    rl.close();
  }
}
