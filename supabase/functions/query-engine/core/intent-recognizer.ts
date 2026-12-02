
import type { Token } from "./tokenizer.ts";

import {
  INTENT_DEFINITIONS,
  type IntentType,
} from "./intent-definitions.ts";

export interface IntentResult {
  intent: IntentType;
  matchedPhrase: string | null;
  confidence: number;
}

export function recognizeIntent(tokens: Token[]): IntentResult {
  const words = tokens
    .filter((token) => token.type !== "punctuation")
    .map((token) => token.normalized);

  let bestMatch: {
    intent: IntentType;
    phrase: string[];
    priority: number;
  } | null = null;

  for (const definition of INTENT_DEFINITIONS) {
    for (const phrase of definition.phrases) {
      if (phrase.length > words.length) {
        continue;
      }

      const matches = words.some((_, startIndex) =>
        phrase.every(
          (word, phraseIndex) =>
            words[startIndex + phraseIndex] === word,
        )
      );

      if (!matches) {
        continue;
      }

      const isBetterMatch =
        !bestMatch ||
        phrase.length > bestMatch.phrase.length ||
        (
          phrase.length === bestMatch.phrase.length &&
          definition.priority > bestMatch.priority
        );

      if (isBetterMatch) {
        bestMatch = {
          intent: definition.type,
          phrase,
          priority: definition.priority,
        };
      }
    }
  }

  if (!bestMatch) {
    return {
      intent: "unknown",
      matchedPhrase: null,
      confidence: 0,
    };
  }

  return {
    intent: bestMatch.intent,
    matchedPhrase: bestMatch.phrase.join(" "),
    confidence: 1,
  };
}
