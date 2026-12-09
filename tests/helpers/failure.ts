import { CommandError } from "~/lib/commands/errors";

/** The CommandError a function throws; fails the test when it throws something else or nothing. */
export function failure(fn: () => unknown): CommandError {
  try {
    fn();
  } catch (error) {
    if (error instanceof CommandError) return error;
    throw error;
  }
  throw new Error("expected a CommandError");
}
