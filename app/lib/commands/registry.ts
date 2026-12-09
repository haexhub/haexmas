import type { Doc } from "~/lib/document/types";
import { CommandError } from "./errors";
import { validate, type Schema } from "./schema";

export type Effect = "read" | "change" | "destructive";
/** `both` = user and agent, `user` = the interface only (locking, FR-039), `agent` = tools only. */
export type Actors = "both" | "user" | "agent";
export type ActorKind = "user" | "agent" | "template";

export interface Actor {
  kind: ActorKind;
  /** Name of the agent as it gave it, empty for the user. */
  name: string;
  brief?: string;
}

export interface CommandContext {
  actor: Actor;
  /** A new stable id (FR-018). */
  newId(): string;
}

/** What a command reports: the ids it created or changed, a short summary, optional data for read commands. */
export interface CommandResult {
  ids: string[];
  summary: string;
  data?: unknown;
}

export interface Localized {
  de: string;
  en: string;
}

export interface CommandDef<A = Record<string, unknown>> {
  /** `group.action`, for example `part.update`. */
  name: string;
  effect: Effect;
  actors: Actors;
  description: Localized;
  input: Schema;
  /** Changes `draft` in place (an Immer draft); read commands must not change it. */
  run(draft: Doc, args: A, ctx: CommandContext): CommandResult;
}

const NAME = /^[a-z]+\.[a-z][a-z_]*$/;

export class CommandRegistry {
  private readonly commands = new Map<string, CommandDef<never>>();

  register<A>(def: CommandDef<A>): this {
    if (!NAME.test(def.name)) throw new Error(`Command name "${def.name}" is not of the form group.action.`);
    if (this.commands.has(def.name)) throw new Error(`Command "${def.name}" is registered twice.`);
    if (def.input.type !== "object") throw new Error(`Command "${def.name}" needs an object as input.`);
    if (!def.description.de.trim() || !def.description.en.trim()) {
      throw new Error(`Command "${def.name}" needs a description in German and English (FR-003).`);
    }
    this.commands.set(def.name, def as unknown as CommandDef<never>);
    return this;
  }

  has(name: string): boolean {
    return this.commands.has(name);
  }

  get(name: string): CommandDef {
    const def = this.commands.get(name);
    if (!def) {
      throw new CommandError({
        code: "unknown_command",
        message: `Unknown command "${name}".`,
        path: "command",
        validValues: [...this.commands.keys()].sort(),
      });
    }
    return def as unknown as CommandDef;
  }

  names(): string[] {
    return [...this.commands.keys()].sort();
  }

  /** The instructions for `describe_commands` (contracts/tools.md). */
  describeAll(names?: readonly string[]): {
    name: string;
    effect: Effect;
    actors: Actors;
    description: Localized;
    input: Schema;
  }[] {
    return this.names()
      .filter((n) => !names || names.includes(n))
      .map((n) => {
        const { name, effect, actors, description, input } = this.get(n);
        return { name, effect, actors, description, input };
      });
  }

  /** Check the arguments of one command against its schema. */
  validateArgs(name: string, args: unknown): void {
    const problem = validate(this.get(name).input, args ?? {}, "args");
    if (problem) throw problem;
  }
}
