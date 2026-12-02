
export interface NormalizedInput {
  originalText: string;
  normalizedText: string;
  matchText: string;
}

export function normalizeInput(input: string): NormalizedInput {
  const originalText = input;

  // Standardize compatible Unicode characters.
  const compatibleText = input.normalize("NFKC");

  let normalizedText = "";
  let previousWasWhitespace = true;

  for (const character of compatibleText) {
    let standardizedCharacter = character;

    // Standardize common quotation marks and dashes.
    switch (character) {
      case "\u2018":
      case "\u2019":
      case "\u201B":
        standardizedCharacter = "'";
        break;

      case "\u201C":
      case "\u201D":
        standardizedCharacter = '"';
        break;

      case "\u2013":
      case "\u2014":
        standardizedCharacter = "-";
        break;
    }

    // Collapse spaces, tabs and newlines into one space.
    if (standardizedCharacter.trim().length === 0) {
      if (!previousWasWhitespace && normalizedText.length > 0) {
        normalizedText += " ";
      }

      previousWasWhitespace = true;
      continue;
    }

    normalizedText += standardizedCharacter;
    previousWasWhitespace = false;
  }

  normalizedText = normalizedText.trim();

  return {
    originalText,
    normalizedText,
    matchText: normalizedText.toLocaleLowerCase("en-US"),
  };
}
