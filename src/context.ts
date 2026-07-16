import type { CommandContext, GlobalOpts, ThomasConfig } from "./types.js";

export function createContext(
  config: ThomasConfig,
  opts: GlobalOpts,
): CommandContext {
  return { config, opts };
}
