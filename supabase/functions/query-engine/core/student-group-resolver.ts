
import type { Token } from "./tokenizer.ts";
import type { StudentGroup } from "../shared/types.ts";

export interface ResolvedStudentGroup {
  code: string;
  label: string;
  category: string;
  matched_phrase: string;
  matched_by: "label" | "alias" | "code";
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

function containsPhrase(
  words: string[],
  phrase: string[],
): boolean {
  if (phrase.length === 0 || phrase.length > words.length) {
    return false;
  }

  for (let start = 0; start <= words.length - phrase.length; start++) {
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

export function resolveStudentGroups(
  tokens: Token[],
  groups: StudentGroup[],
): ResolvedStudentGroup[] {
  const words = tokens
    .filter((token) => token.type !== "punctuation")
    .flatMap((token) => normalizePhrase(token.normalized));

  const resolved = new Map<string, ResolvedStudentGroup>();

  for (const group of groups) {
    
const candidates = [
  {
    value: group.label,
    type: "label" as const,
  },
  {
    value: group.code,
    type: "code" as const,
  },
  ...group.aliases.map((alias) => ({
    value: alias,
    type: "alias" as const,
  })),
];


    let bestMatch: {
      value: string;
      type: "label" | "alias" | "code";
      length: number;
    } | null = null;

    for (const candidate of candidates) {
      const phrase = normalizePhrase(candidate.value);

      if (!containsPhrase(words, phrase)) {
        continue;
      }

      if (!bestMatch || phrase.length > bestMatch.length) {
        bestMatch = {
          value: candidate.value,
          type: candidate.type,
          length: phrase.length,
        };
      }
    }

    if (!bestMatch) {
      continue;
    }

    resolved.set(group.code, {
      code: group.code,
      label: group.label,
      category: group.category,
      matched_phrase: bestMatch.value,
      matched_by: bestMatch.type,
    });
  }

  return [...resolved.values()];
}
