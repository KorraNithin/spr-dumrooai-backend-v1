
export interface Token {
  value: string;
  normalized: string;
  position: number;
  type: "word" | "number" | "punctuation";
}

export function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let current = "";

  function addToken(value: string) {
    if (!value) return;

    const isNumber = /^\d+$/.test(value);

    tokens.push({
      value,
      normalized: value.toLocaleLowerCase("en-US"),
      position: tokens.length,
      type: isNumber ? "number" : "word",
    });
  }

  for (const character of input) {
    if (/\s/.test(character)) {
      addToken(current);
      current = "";
      continue;
    }

    if (/[.,!?;:()]/.test(character)) {
      addToken(current);
      current = "";

      tokens.push({
        value: character,
        normalized: character,
        position: tokens.length,
        type: "punctuation",
      });

      continue;
    }

    current += character;
  }

  addToken(current);

  return tokens;
}
