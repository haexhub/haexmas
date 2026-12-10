import { schwibbogenExample } from "./schwibbogen";
import { starExample } from "./star";
import type { Example } from "./types";

export type { Example, ExamplePart, ExampleRef } from "./types";
export { exampleSource } from "./types";

/** The example projects that come with the extension (FR-004): one with the template and one entirely without. */
export const EXAMPLES: readonly Example[] = [schwibbogenExample, starExample];

export const getExample = (id: string): Example | undefined => EXAMPLES.find((e) => e.id === id);
