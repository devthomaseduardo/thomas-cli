import type { ExitCode } from "../types.js";

export class ThomasError extends Error {
  readonly exitCode: ExitCode;
  readonly hint?: string;

  constructor(message: string, exitCode: ExitCode = 1, hint?: string) {
    super(message);
    this.name = "ThomasError";
    this.exitCode = exitCode;
    if (hint !== undefined) this.hint = hint;
  }
}

export function formatError(err: unknown): string {
  if (err instanceof ThomasError) {
    return err.hint ? `${err.message}\n  Dica: ${err.hint}` : err.message;
  }
  if (err instanceof Error) return err.message;
  return String(err);
}

export function exitCodeFromError(err: unknown): ExitCode {
  if (err instanceof ThomasError) return err.exitCode;
  return 1;
}
