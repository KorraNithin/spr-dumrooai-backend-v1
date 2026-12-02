import type { Token } from "./tokenizer.ts";
import type { Dataset } from "../shared/types.ts";

export interface ResolvedDataset {
  table_name: string;
  label: string;
  matched_phrase: string;
}

function normalizePhrase(value: string): string[] {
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

export function resolveDatasets(
  tokens: Token[],
  datasets: Dataset[],
): ResolvedDataset[] {
  const words = tokens
    .filter((token) => token.type !== "punctuation")
    .flatMap((token) => normalizePhrase(token.normalized));

  const resolved = new Map<string, ResolvedDataset>();

  for (const dataset of datasets) {
    const phrases = [
      dataset.label,
      dataset.table_name,
      ...dataset.aliases,
    ];

    // Prefer the longest matching phrase for this dataset.
    const matchedPhrase = phrases
      .filter((phrase) => {
        return findPhrase(words, normalizePhrase(phrase));
      })
      .sort(
        (a, b) =>
          normalizePhrase(b).length - normalizePhrase(a).length,
      )[0];

    if (!matchedPhrase) continue;

    resolved.set(dataset.table_name, {
      table_name: dataset.table_name,
      label: dataset.label,
      matched_phrase: matchedPhrase,
    });
  }

  return [...resolved.values()];
}