/** Error codes of commands and tools (contracts/tools.md). */
export type ErrorCode =
  | "invalid_input"
  | "unknown_command"
  | "not_found"
  | "locked"
  | "needs_destructive"
  | "no_project"
  | "conflict"
  | "too_large"
  | "invalid_contour";

export interface CommandErrorInfo {
  code: ErrorCode;
  /** The cause in a sentence. */
  message: string;
  /** Where in the input the problem is, for example `commands[2].args.thickness`. */
  path?: string;
  /** What would have been accepted. */
  validValues?: unknown[];
  /** Index of the failing command in a batch. */
  commandIndex?: number;
}

/** A command failed. Nothing has been changed (FR-034). */
export class CommandError extends Error implements CommandErrorInfo {
  readonly code: ErrorCode;
  readonly path?: string;
  readonly validValues?: unknown[];
  commandIndex?: number;

  constructor(info: CommandErrorInfo) {
    super(info.message);
    this.name = "CommandError";
    this.code = info.code;
    this.path = info.path;
    this.validValues = info.validValues;
    this.commandIndex = info.commandIndex;
  }

  toJSON(): CommandErrorInfo {
    const info: CommandErrorInfo = { code: this.code, message: this.message };
    if (this.path !== undefined) info.path = this.path;
    if (this.validValues !== undefined) info.validValues = this.validValues;
    if (this.commandIndex !== undefined) info.commandIndex = this.commandIndex;
    return info;
  }
}

export const invalid = (message: string, path?: string, validValues?: unknown[]): CommandError =>
  new CommandError({ code: "invalid_input", message, path, validValues });
