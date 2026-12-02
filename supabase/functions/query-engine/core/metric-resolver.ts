
import type { Token } from "./tokenizer.ts";
import type { Metric } from "../shared/types.ts";

export interface ResolvedMetric {
  table_name: string;
  field: string;
  label: string;
  unit: string | null;
  description: string | null;
  matched_phrase: string;
  matched_by: "label" | "field" | "table";
}

function normalizeMetadataPhrase(value: string): string[] {
  return value
    .normalize("NFKC")
    .toLocaleLowerCase("en-US")
    .replaceAll("_", " ")
    .replaceAll("-", " ")
    .split(" ")
    .filter((word) => word.length > 0);
}

function findPhrase(
  words: string[],
  phrase: string[],
): boolean {
  if (phrase.length === 0 || phrase.length > words.length) {
    return false;
  }

  for (
    let start = 0;
    start <= words.length - phrase.length;
    start++
  ) {
    let matches = true;

    for (let index = 0; index < phrase.length; index++) {
      if (words[start + index] !== phrase[index]) {
        matches = false;
        break;
      }
    }

    if (matches) return true;
  }

  return false;
}

export function resolveMetrics(
  tokens: Token[],
  metrics: Metric[],
): ResolvedMetric[] {
  const words = tokens
    .filter((token) => token.type !== "punctuation")
    .flatMap((token) =>
      normalizeMetadataPhrase(token.normalized)
    );

  const resolved = new Map<string, ResolvedMetric>();

  for (const metric of metrics) {
    const labelWords = normalizeMetadataPhrase(metric.label);
    const fieldWords = normalizeMetadataPhrase(metric.field);
    const tableWords = normalizeMetadataPhrase(metric.table_name);

    const labelMatched = findPhrase(words, labelWords);
    const fieldMatched = findPhrase(words, fieldWords);
    const tableMatched = findPhrase(words, tableWords);

    if (!labelMatched && !fieldMatched && !tableMatched) {
      continue;
    }

    let matchedBy: ResolvedMetric["matched_by"];
    let matchedPhrase: string;

    if (labelMatched) {
      matchedBy = "label";
      matchedPhrase = metric.label;
    } else if (fieldMatched) {
      matchedBy = "field";
      matchedPhrase = metric.field;
    } else {
      matchedBy = "table";
      matchedPhrase = metric.table_name;
    }

    const key = `${metric.table_name}.${metric.field}`;

    resolved.set(key, {
      table_name: metric.table_name,
      field: metric.field,
      label: metric.label,
      unit: metric.unit,
      description: metric.description,
      matched_phrase: matchedPhrase,
      matched_by: matchedBy,
    });
  }

  return [...resolved.values()];
}
