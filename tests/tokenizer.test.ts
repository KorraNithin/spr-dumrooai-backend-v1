
import { tokenize } from "../supabase/functions/query-engine/core/tokenizer.ts";

Deno.test("splits a sentence into tokens", () => {
  const result = tokenize(
    "Show enrollment for Emma C Attales in 2024",
  );

  const values = result.map((token) => token.value);

  if (values.length !== 8) {
    throw new Error(`Expected 8 tokens, received ${values.length}`);
  }
});

Deno.test("identifies numeric tokens", () => {
  const result = tokenize("Show enrollment in 2024");

  const year = result.find((token) => token.value === "2024");

  if (year?.type !== "number") {
    throw new Error("Year was not identified as a number.");
  }
});

Deno.test("identifies punctuation", () => {
  const result = tokenize("Show enrollment, please.");

  const punctuation = result.filter(
    (token) => token.type === "punctuation",
  );

  if (punctuation.length !== 2) {
    throw new Error("Punctuation detection failed.");
  }
});

Deno.test("preserves original token positions", () => {
  const result = tokenize("Show student data");

  if (
    result[0].position !== 0 ||
    result[1].position !== 1 ||
    result[2].position !== 2
  ) {
    throw new Error("Token positions are incorrect.");
  }
});
