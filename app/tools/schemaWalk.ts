/** Helpers for tests that read tool schemas: the subset of JSON Schema haex-vault offers a model. */
export interface Schema {
  type?: string;
  description?: string;
  properties?: Record<string, Schema>;
  required?: string[];
  items?: Schema;
  enum?: unknown[];
}

export interface ManifestTool {
  name: string;
  title: { de: string; en: string };
  description: string;
  inputSchema: Schema;
  effect: string;
  examples: { de: string[]; en: string[] };
}

const KEYWORDS = new Set(["type", "description", "properties", "required", "items", "enum"]);
const TYPES = ["object", "string", "number", "integer", "boolean", "array"];

export const inSubset = (schema: Schema): boolean =>
  Object.keys(schema).every((key) => KEYWORDS.has(key)) &&
  TYPES.includes(schema.type ?? "") &&
  Object.values(schema.properties ?? {}).every(inSubset) &&
  (schema.items === undefined || inSubset(schema.items));

/** Every property name anywhere in the schema. */
export const propertyNames = (schema: Schema): string[] => [
  ...Object.keys(schema.properties ?? {}),
  ...Object.values(schema.properties ?? {}).flatMap(propertyNames),
  ...(schema.items ? propertyNames(schema.items) : []),
];

/** Every description anywhere in the schema. */
export const descriptions = (schema: Schema): string[] => [
  ...(schema.description ? [schema.description] : []),
  ...Object.values(schema.properties ?? {}).flatMap(descriptions),
  ...(schema.items ? descriptions(schema.items) : []),
];

/** A number with a fraction anywhere in a JSON value (the manifest is canonical JSON without fractions). */
export const hasFraction = (value: unknown): boolean =>
  typeof value === "number"
    ? !Number.isInteger(value)
    : Array.isArray(value)
      ? value.some(hasFraction)
      : value !== null && typeof value === "object"
        ? Object.values(value).some(hasFraction)
        : false;
