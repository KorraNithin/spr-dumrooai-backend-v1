
import type { Token } from "./tokenizer.ts";

export type QueryOperation =
  | "retrieve"
  | "existence"
  | "school_overview"
  | "condition";

export type ConditionOperator =
  | "equals"
  | "greater_than"
  | "less_than"
  | "greater_than_or_equal"
  | "less_than_or_equal";

export interface QueryCondition {
  operator: ConditionOperator;
  value: number;
}

export interface ResolvedOperation {
  type: QueryOperation;
  condition: QueryCondition | null;
  issues: string[];
}

interface OperatorDefinition {
  operator: ConditionOperator;
  phrases: string[][];
}

const OPERATOR_DEFINITIONS: OperatorDefinition[] = [
  {
    operator: "greater_than_or_equal",
    phrases: [
      ["greater", "than", "or", "equal", "to"],
      ["at", "least"],
      ["no", "less", "than"],
    ],
  },
  {
    operator: "less_than_or_equal",
    phrases: [
      ["less", "than", "or", "equal", "to"],
      ["at", "most"],
      ["no", "more", "than"],
    ],
  },
  {
    operator: "greater_than",
    phrases: [
      ["greater", "than"],
      ["more", "than"],
      ["above"],
      ["over"],
    ],
  },
  {
    operator: "less_than",
    phrases: [
      ["less", "than"],
      ["fewer", "than"],
      ["below"],
      ["under"],
    ],
  },
  {
    operator: "equals",
    phrases: [
      ["equal", "to"],
      ["exactly"],
    ],
  },
];

const EXISTENCE_PHRASES: string[][] = [
  ["have", "data"],
  ["has", "data"],
  ["any", "data"],
  ["data", "available"],
  ["available", "data"],
  ["does", "it", "exist"],
  ["exist"],
  ["exists"],
];

const SCHOOL_OVERVIEW_PHRASES: string[][] = [
  ["details"],
  ["detail"],
  ["information"],
  ["overview"],
  ["profile"],
  ["tell", "me", "about"],
  ["what", "do", "you", "know", "about"],
  ["complete", "profile"],
  ["school", "details"],
  ["school", "information"],
];

function getWords(tokens: Token[]): string[] {
  return tokens
    .filter((token) => token.type !== "punctuation")
    .map((token) => token.normalized);
}

function findPhrase(
  words: string[],
  phrase: string[],
): number {
  if (phrase.length === 0 || phrase.length > words.length) {
    return -1;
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

    if (matches) {
      return start;
    }
  }

  return -1;
}


function hasWordAfter(
  words: string[],
  firstWord: string,
  secondWord: string,
): boolean {
  const firstIndex = words.indexOf(firstWord);

  if (firstIndex === -1) {
    return false;
  }

  return words.slice(firstIndex + 1).includes(secondWord);
}


function resolveCondition(
  tokens: Token[],
  words: string[],
): ResolvedOperation | null {
  let bestMatch: {
    operator: ConditionOperator;
    phrase: string[];
    position: number;
  } | null = null;

  for (const definition of OPERATOR_DEFINITIONS) {
    for (const phrase of definition.phrases) {
      const position = findPhrase(words, phrase);

      if (position === -1) {
        continue;
      }

      if (
        bestMatch === null ||
        phrase.length > bestMatch.phrase.length
      ) {
        bestMatch = {
          operator: definition.operator,
          phrase,
          position,
        };
      }
    }
  }

  if (!bestMatch) {
    return null;
  }

  // Look for the numeric comparison value after the operator.
  const valueToken = tokens
    .filter((token) => token.type === "number")
    .find((token) => {
      const position = words.indexOf(token.normalized);

      return position >=
        bestMatch!.position + bestMatch!.phrase.length;
    });

  if (!valueToken) {
    return {
      type: "condition",
      condition: null,
      issues: [
        "A numeric value is required for the requested comparison.",
      ],
    };
  }

  const value = Number(valueToken.normalized);

  if (!Number.isFinite(value)) {
    return {
      type: "condition",
      condition: null,
      issues: [
        "The comparison value must be a valid number.",
      ],
    };
  }

  return {
    type: "condition",
    condition: {
      operator: bestMatch.operator,
      value,
    },
    issues: [],
  };
}

export function resolveOperation(
  tokens: Token[],
): ResolvedOperation {
  const words = getWords(tokens);

  // A comparison takes priority over a general existence question.
  const condition = resolveCondition(tokens, words);

  if (condition) {
    return condition;
  }

  const existenceMatched =
  EXISTENCE_PHRASES.some(
    (phrase) => findPhrase(words, phrase) !== -1,
  ) ||
  hasWordAfter(words, "have", "data") ||
  hasWordAfter(words, "has", "data") ||
  hasWordAfter(words, "any", "data") ||
  hasWordAfter(words, "available", "data") ||
  hasWordAfter(words, "is", "exist") ||
  hasWordAfter(words, "does", "exist");

  if (existenceMatched) {
    return {
      type: "existence",
      condition: null,
      issues: [],
    };
  }

    const schoolOverviewMatched =
    SCHOOL_OVERVIEW_PHRASES.some(
      (phrase) => findPhrase(words, phrase) !== -1,
    );

  if (schoolOverviewMatched) {
    return {
      type: "school_overview",
      condition: null,
      issues: [],
    };
  }

  // Existing retrieval remains the default operation.
  return {
    type: "retrieve",
    condition: null,
    issues: [],
  };
}
