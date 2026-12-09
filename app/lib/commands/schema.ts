import { invalid, type CommandError } from "./errors";

/**
 * The subset of JSON Schema the extension manifest allows (haex-vault spec 018): `type`,
 * `description`, `properties`, `required`, `items`, `enum`. Rules beyond that (a number above
 * zero, a name that is not empty) belong to the command that owns the field.
 */
export interface Schema {
  type: "object" | "string" | "number" | "integer" | "boolean" | "array";
  description?: string;
  properties?: Record<string, Schema>;
  required?: string[];
  items?: Schema;
  enum?: (string | number | boolean)[];
}

const typeName = (value: unknown): string =>
  value === null ? "null" : Array.isArray(value) ? "array" : typeof value;

/** Check `value` against `schema`. Returns the first problem with its path and what would be valid, or null. */
export function validate(schema: Schema, value: unknown, path = ""): CommandError | null {
  const here = path || "input";

  switch (schema.type) {
    case "object": {
      if (typeName(value) !== "object") return invalid(`${here} must be an object, got ${typeName(value)}.`, path);
      const record = value as Record<string, unknown>;
      const properties = schema.properties ?? {};
      for (const name of schema.required ?? []) {
        if (record[name] === undefined) {
          return invalid(`${join(path, name)} is required.`, join(path, name), Object.keys(properties));
        }
      }
      for (const [name, v] of Object.entries(record)) {
        const propertySchema = properties[name];
        if (!propertySchema) {
          return invalid(`${join(path, name)} is not a known field.`, join(path, name), Object.keys(properties));
        }
        if (v === undefined) continue;
        const problem = validate(propertySchema, v, join(path, name));
        if (problem) return problem;
      }
      return null;
    }
    case "array": {
      if (!Array.isArray(value)) return invalid(`${here} must be a list, got ${typeName(value)}.`, path);
      if (!schema.items) return null;
      for (const [index, item] of value.entries()) {
        const problem = validate(schema.items, item, `${path}[${index}]`);
        if (problem) return problem;
      }
      return null;
    }
    case "string":
      if (typeof value !== "string") return invalid(`${here} must be a string, got ${typeName(value)}.`, path);
      return checkEnum(schema, value, path);
    case "number":
      if (typeof value !== "number" || !Number.isFinite(value)) {
        return invalid(`${here} must be a finite number, got ${typeName(value)}.`, path);
      }
      return checkEnum(schema, value, path);
    case "integer":
      if (typeof value !== "number" || !Number.isInteger(value)) {
        return invalid(`${here} must be a whole number, got ${typeof value === "number" ? value : typeName(value)}.`, path);
      }
      return checkEnum(schema, value, path);
    case "boolean":
      if (typeof value !== "boolean") return invalid(`${here} must be true or false, got ${typeName(value)}.`, path);
      return checkEnum(schema, value, path);
  }
}

function checkEnum(schema: Schema, value: string | number | boolean, path: string): CommandError | null {
  if (schema.enum && !schema.enum.includes(value)) {
    return invalid(`${path || "input"} must be one of ${schema.enum.join(", ")}, got ${String(value)}.`, path, schema.enum);
  }
  return null;
}

function join(path: string, name: string): string {
  return path ? `${path}.${name}` : name;
}
