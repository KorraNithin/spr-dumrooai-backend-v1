
import type { Token } from "./tokenizer.ts";

const REQUEST_PREFIXES: string[][] = [
  ["could", "you", "please", "show", "me"],
  ["can", "you", "please", "show", "me"],
  ["please", "show", "me"],
  ["i", "want", "to", "see"],
  ["i", "want", "details", "of"],
  ["give", "me", "details", "of"],
  ["give", "me", "information", "about"],
  ["show", "me", "details", "of"],
  ["show", "me", "information", "about"],
  ["tell", "me", "about"],
  ["fetch", "records", "for"],
  ["get", "information", "about"],
  ["show", "me"],
  ["give", "me"],
  ["get", "me"],
  ["find", "me"],
  ["i", "want"],
  ["please"],
  ["show"],
  ["give"],
  ["get"],
  ["find"],
  ["fetch"],
  ["display"],
  ["list"],
  ["tell"],
];

const QUESTION_PREFIXES: string[][] = [
  ["does"],
  ["do"],
  ["is"],
  ["are"],
  ["has"],
  ["have"],
  ["what", "is"],
  ["what", "are"],
  ["which"],
];

const REQUEST_SUFFIXES: string[][] = [
  ["school", "details"],
  ["school", "information"],
  ["school", "data"],
  ["school", "records"],
  ["details", "of", "the", "school"],
  ["information", "about", "the", "school"],
  ["details"],
  ["information"],
  ["data"],
  ["records"],
  ["please"],
];

const CONNECTORS = new Set([
  "for",
  "of",
  "about",
  "regarding",
  "at",
  "the",
]);

const PREDICATE_BOUNDARIES = new Set([
  "have",
  "has",
  "does",
  "do",
  "is",
  "are",
  "with",
  "whose",
  "where",
  "whether",
]);

function normalizeWords(value: string): string[] {
  return value
    .normalize("NFKC")
    .toLocaleLowerCase("en-US")
    .replaceAll("_", " ")
    .replaceAll("-", " ")
    .split(" ")
    .filter(Boolean);
}

function matchesAtStart(
  words: string[],
  phrase: string[],
): boolean {
  return phrase.every(
    (word, index) => words[index] === word,
  );
}

function matchesAtEnd(
  words: string[],
  phrase: string[],
): boolean {
  const start = words.length - phrase.length;

  if (start < 0) return false;

  return phrase.every(
    (word, index) => words[start + index] === word,
  );
}

function removePrefixes(
  words: string[],
  prefixes: string[][],
): string[] {
  let result = [...words];
  let changed = true;

  const orderedPrefixes = [...prefixes].sort(
    (a, b) => b.length - a.length,
  );

  while (changed && result.length > 0) {
    changed = false;

    for (const prefix of orderedPrefixes) {
      if (matchesAtStart(result, prefix)) {
        result = result.slice(prefix.length);
        changed = true;
        break;
      }
    }
  }

  return result;
}

function removeSuffixes(
  words: string[],
  suffixes: string[][],
): string[] {
  let result = [...words];
  let changed = true;

  const orderedSuffixes = [...suffixes].sort(
    (a, b) => b.length - a.length,
  );

  while (changed && result.length > 0) {
    changed = false;

    for (const suffix of orderedSuffixes) {
      if (matchesAtEnd(result, suffix)) {
        result = result.slice(
          0,
          result.length - suffix.length,
        );

        changed = true;
        break;
      }
    }
  }

  return result;
}

function removeMetricPhrases(
  words: string[],
  metricPhrases: string[],
): string[] {
  const result = [...words];

  const phrases = metricPhrases
    .map(normalizeWords)
    .filter((phrase) => phrase.length > 0)
    .sort((a, b) => b.length - a.length);

  for (const phrase of phrases) {
    for (
      let start = 0;
      start <= result.length - phrase.length;
      start++
    ) {
      const matches = phrase.every(
        (word, index) =>
          result[start + index] === word,
      );

      if (matches) {
        result.splice(start, phrase.length);
        break;
      }
    }
  }

  return result;
}

function removeLeadingConnectors(
  words: string[],
): string[] {
  let result = [...words];

  while (
    result.length > 0 &&
    CONNECTORS.has(result[0])
  ) {
    result = result.slice(1);
  }

  return result;
}

function removePredicate(
  words: string[],
): string[] {
  const boundaryIndex = words.findIndex(
    (word) => PREDICATE_BOUNDARIES.has(word),
  );

  if (boundaryIndex === -1) {
    return words;
  }

  return words.slice(0, boundaryIndex);
}

function restoreSchoolNameCapitalization(
  originalWords: string[],
  normalizedWords: string[],
): string {
  const restoredWords: string[] = [];
  const usedIndexes = new Set<number>();

  for (const normalizedWord of normalizedWords) {
    const originalIndex = originalWords.findIndex(
      (word, index) =>
        !usedIndexes.has(index) &&
        normalizeWords(word).join(" ") === normalizedWord,
    );

    if (originalIndex !== -1) {
      restoredWords.push(originalWords[originalIndex]);
      usedIndexes.add(originalIndex);
    } else {
      restoredWords.push(normalizedWord);
    }
  }

  return restoredWords.join(" ");
}

export function extractSchoolName(
  tokens: Token[],
  metricPhrases: string[] = [],
): string | null {
  // Keep original token values for capitalization.
  const originalWords = tokens
    .filter((token) => token.type !== "punctuation")
    .map((token) => token.value.trim())
    .filter(Boolean);

  if (originalWords.length === 0) {
    return null;
  }

  // Create a normalized copy for phrase matching.
  let words = originalWords.flatMap(normalizeWords);

  if (words.length === 0) {
    return null;
  }

  // Remove request wording and question prefixes.
  words = removePrefixes(words, REQUEST_PREFIXES);
  words = removePrefixes(words, QUESTION_PREFIXES);

  // Remove recognized metric phrases.
  words = removeMetricPhrases(words, metricPhrases);

  // Remove leading connectors.
  words = removeLeadingConnectors(words);

  // Remove question predicates.
  words = removePredicate(words);

  // Remove trailing request wording.
  words = removeSuffixes(words, REQUEST_SUFFIXES);
  words = removeGenericTrailingSchool(words);

  // Clean up connectors left after removal.
  words = removeLeadingConnectors(words);

  if (words.length === 0) {
    return null;
  }

  // Restore capitalization from the original user input.
  const schoolName = restoreSchoolNameCapitalization(
    originalWords,
    words,
  ).trim();

  return schoolName || null;
}

function removeGenericTrailingSchool(
  words: string[],
): string[] {
  if (words.length < 2) {
    return words;
  }

  const lastWord = words[words.length - 1];
  const previousWord = words[words.length - 2];

  const actualSchoolTypes = new Set([
    "elementary",
    "high",
    "middle",
    "junior",
    "senior",
  ]);

  if (
    lastWord === "school" &&
    !actualSchoolTypes.has(previousWord)
  ) {
    return words.slice(0, -1);
  }

  return words;
}



export interface SchoolContext {
  schoolName: string | null;
  locationName: string | null;
  locationType: "district" | "county" | "place" | null;
}


export function extractSchoolContext(
  tokens: Token[],
  metricPhrases: string[] = [],
): SchoolContext {
  let schoolTokens: Token[] = tokens;
  let locationTokens: Token[] = [];

  // 1. Detect an explicit comma separator.
  // Example: "Lincoln Elementary, Absecon"
  const commaIndex = tokens.findIndex(
    (token) =>
      token.type === "punctuation" &&
      token.value.includes(","),
  );

  if (commaIndex !== -1) {
    schoolTokens = tokens.slice(0, commaIndex);
    locationTokens = tokens.slice(commaIndex + 1);
  } else {
    // 2. Detect the last "in" separator.
    // Example: "Lincoln Elementary in Atlantic County"
    const inIndexes = tokens
      .map((token, index) =>
        token.type !== "punctuation" &&
        normalizeWords(token.value).length === 1 &&
        normalizeWords(token.value)[0] === "in"
          ? index
          : -1
      )
      .filter((index) => index !== -1);

    const separatorIndex = inIndexes.at(-1);

    if (
      separatorIndex !== undefined &&
      separatorIndex > 0 &&
      separatorIndex < tokens.length - 1
    ) {
      schoolTokens = tokens.slice(0, separatorIndex);
      locationTokens = tokens.slice(separatorIndex + 1);
    } else {
      // 3. Detect location suffixes without "in" or a comma.
      //
      // Examples:
      // "Franklin Elementary Kearny district"
      // "Franklin Elementary Atlantic County"
      // "Franklin Elementary Kearny School District"

      const normalizedTokens = tokens.map((token) =>
        token.type === "punctuation"
          ? []
          : normalizeWords(token.value)
      );

      let locationMarkerIndex = -1;
      let locationMarker: "county" | "district" | null = null;

      for (let i = normalizedTokens.length - 1; i >= 0; i--) {
        const words = normalizedTokens[i];

        if (words.includes("county")) {
          locationMarkerIndex = i;
          locationMarker = "county";
          break;
        }

        if (words.includes("district")) {
          locationMarkerIndex = i;
          locationMarker = "district";
          break;
        }
      }

      if (locationMarkerIndex !== -1 && locationMarker) {
        // Include the location name immediately before its suffix.
        let locationStartIndex = locationMarkerIndex - 1;

        // Handle "Kearny School District".
        if (
          locationMarker === "district" &&
          locationStartIndex >= 0 &&
          normalizedTokens[locationStartIndex].includes("school")
        ) {
          locationStartIndex--;
        }

        if (locationStartIndex >= 0) {
          schoolTokens = tokens.slice(0, locationStartIndex);
          locationTokens = tokens.slice(locationStartIndex);
        }
      }
    }
  }

  // 4. Extract the school name using existing tested logic.
  const schoolName = extractSchoolName(
    schoolTokens,
    metricPhrases,
  );

  // 5. Clean and normalize the location.
  const originalLocationWords = locationTokens
    .filter((token) => token.type !== "punctuation")
    .map((token) => token.value.trim())
    .filter(Boolean);

  const locationWords = originalLocationWords
    .flatMap(normalizeWords);

  const locationName = locationWords.length > 0
    ? restoreSchoolNameCapitalization(
        originalLocationWords,
        locationWords,
      ).trim()
    : null;

  // 6. Identify the location type.
  const normalizedLocation = locationWords.join(" ");

  let locationType: SchoolContext["locationType"] = null;

  if (normalizedLocation) {
    if (locationWords.includes("county")) {
      locationType = "county";
    } else if (locationWords.includes("district")) {
      locationType = "district";
    } else {
      locationType = "place";
    }
  }

  return {
    schoolName,
    locationName: locationName || null,
    locationType,
  };
}


export interface ComparisonSchoolContexts {
  schoolA: SchoolContext;
  schoolB: SchoolContext;
  issues: string[];
}

function removeLeadingComparisonConnectors(
  tokens: Token[],
): Token[] {
  const connectors = new Set([
    "and",
    "with",
    "versus",
    "vs",
    "to",
    "against",
    "between",
  ]);

  let result = [...tokens];

  while (result.length > 0) {
    const firstToken = result.find(
      (token) => token.type !== "punctuation",
    );

    if (!firstToken || !connectors.has(firstToken.normalized)) {
      break;
    }

    const index = result.indexOf(firstToken);
    result = result.slice(index + 1);
  }

  return result;
}

function removeComparisonPrefix(tokens: Token[]): Token[] {
  const prefixes = [
    ["difference", "between"],
    ["compare", "between"],
["comparison", "between"],
["difference", "between"],
["comparison", "of"],
["compare", "with"],
["compare", "both"],
["compare"],
["comparison"],
    ["comparison", "between"],
    ["comparison", "of"],
    ["compare"],
    ["comparison"],
  ];

  const significantTokens = tokens
    .map((token, index) => ({
      token,
      index,
    }))
    .filter(({ token }) => token.type !== "punctuation");

  for (const prefix of prefixes) {
    const matches = prefix.every(
      (word, index) =>
        significantTokens[index]?.token.normalized === word,
    );

    if (matches) {
      const lastIndex =
        significantTokens[prefix.length - 1].index;

      return tokens.slice(lastIndex + 1);
    }
  }

  return tokens;
}


function findComparisonSeparator(tokens: Token[]): number {
  const significantTokens = tokens
    .map((token, index) => ({
      token,
      index,
    }))
    .filter(({ token }) => token.type !== "punctuation");

  // Natural-language words used to separate two schools.
  const separators = new Set([
    "and",
    "with",
    "versus",
    "vs",
    "to",
    "against",
  ]);

  const matches = significantTokens.filter(
    ({ token }) => separators.has(token.normalized),
  );

  // Use the last matching separator.
  return matches.length > 0
    ? matches[matches.length - 1].index
    : -1;
}


export function extractComparisonSchoolContexts(
  tokens: Token[],
  metricPhrases: string[] = [],
): ComparisonSchoolContexts {
  const cleanedTokens = removeLeadingComparisonConnectors(
  removeComparisonPrefix(tokens),
);

  const separatorIndex =
    findComparisonSeparator(cleanedTokens);

  if (separatorIndex === -1) {
    return {
      schoolA: {
        schoolName: null,
        locationName: null,
        locationType: null,
      },
      schoolB: {
        schoolName: null,
        locationName: null,
        locationType: null,
      },
      issues: [
        "Could not identify two schools. Separate them using 'and', 'vs', or 'versus'.",
      ],
    };
  }

  const firstSchoolTokens =
    cleanedTokens.slice(0, separatorIndex);

  const secondSchoolTokens =
    cleanedTokens.slice(separatorIndex + 1);

  const schoolA = extractSchoolContext(
    firstSchoolTokens,
    metricPhrases,
  );

  const schoolB = extractSchoolContext(
    secondSchoolTokens,
    metricPhrases,
  );

  const issues: string[] = [];

  if (!schoolA.schoolName) {
    issues.push("Could not identify the first school.");
  }

  if (!schoolB.schoolName) {
    issues.push("Could not identify the second school.");
  }

  return {
    schoolA,
    schoolB,
    issues,
  };
}
