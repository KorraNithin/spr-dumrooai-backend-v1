
import { normalizeInput } from "../supabase/functions/query-engine/core/input-normalizer.ts";

Deno.test("normalizes extra spaces", () => {
  const result = normalizeInput(
    "  Show   enrollment   for Emma C Attales  ",
  );

  if (result.normalizedText !== "Show enrollment for Emma C Attales") {
    throw new Error("Whitespace normalization failed.");
  }
});

Deno.test("creates lowercase matching text", () => {
  const result = normalizeInput("SHOW ENROLLMENT");

  if (result.matchText !== "show enrollment") {
    throw new Error("Case normalization failed.");
  }
});

Deno.test("preserves original input", () => {
  const input = "  Show   Enrollment  ";
  const result = normalizeInput(input);

  if (result.originalText !== input) {
    throw new Error("Original input was changed.");
  }
});

Deno.test("normalizes smart punctuation", () => {
  const result = normalizeInput("Show Emma’s enrollment");

  if (result.normalizedText !== "Show Emma's enrollment") {
    throw new Error("Punctuation normalization failed.");
  }
});
