import type { Finding } from "./types";

/** The i18n key under `checks.kinds` and the values for the sentence of a finding, so the interface can write it in the language of the user. */
export function findingText(finding: Pick<Finding, "kind" | "data">): { key: string; params: Record<string, string | number> } {
  const { data } = finding;
  const key = finding.kind === "missing_variant_or_layer" ? `checks.kinds.missing_variant_or_layer_${String(data.missing)}` : `checks.kinds.${finding.kind}`;
  return { key, params: { ...data, ...(data.reason !== undefined ? { reason: `checks.reasons.${String(data.reason)}` } : {}) } };
}
