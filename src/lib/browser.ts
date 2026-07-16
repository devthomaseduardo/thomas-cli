import type { GlobalOpts } from "../types.js";
import { log } from "./logger.js";
import { run } from "./run.js";

/**
 * Open a URL in the default browser (Linux: xdg-open).
 */
export async function openBrowser(
  url: string,
  opts?: GlobalOpts,
): Promise<void> {
  const runOpts = opts !== undefined ? { opts } : {};
  try {
    await run("xdg-open", [url], { ...runOpts, reject: false });
  } catch {
    log.warn(`Não foi possível abrir o browser em ${url}`);
  }
}
