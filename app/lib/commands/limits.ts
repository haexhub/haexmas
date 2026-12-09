/** Limits every caller of the command layer keeps (contracts/tools.md). */

/** The longest answer a tool hands to the agent: 64 KiB of text. */
export const MAX_ANSWER_BYTES = 64 * 1024;

/** The most commands one `apply_commands` call may carry. */
export const MAX_COMMANDS_PER_CALL = 200;
