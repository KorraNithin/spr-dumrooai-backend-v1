
import { tokenize } from "../supabase/functions/query-engine/core/tokenizer.ts";
import { recognizeIntent } from "../supabase/functions/query-engine/core/intent-recognizer.ts";

Deno.test("recognizes retrieve intent", () => {
  const result = recognizeIntent(
    tokenize("Show enrollment data"),
  );

  if (result.intent !== "retrieve") {
    throw new Error("Retrieve intent was not recognized.");
  }
});

Deno.test("recognizes compare intent", () => {
  const result = recognizeIntent(
    tokenize("Compare two schools"),
  );

  if (result.intent !== "compare") {
    throw new Error("Compare intent was not recognized.");
  }
});

Deno.test("recognizes summarize intent", () => {
  const result = recognizeIntent(
    tokenize("Give an overview of attendance"),
  );

  if (result.intent !== "summarize") {
    throw new Error("Summarize intent was not recognized.");
  }
});

Deno.test("recognizes trend intent", () => {
  const result = recognizeIntent(
    tokenize("Show enrollment trends"),
  );

  if (result.intent !== "trend") {
    throw new Error("Trend intent was not recognized.");
  }
});

Deno.test("recognizes rank intent", () => {
  const result = recognizeIntent(
    tokenize("Find the top schools"),
  );

  if (result.intent !== "rank") {
    throw new Error("Rank intent was not recognized.");
  }
});

Deno.test("returns unknown for unsupported requests", () => {
  const result = recognizeIntent(
    tokenize("Hello there"),
  );

  if (result.intent !== "unknown") {
    throw new Error("Unknown intent was not handled.");
  }
});

Deno.test("prefers a longer matching phrase", () => {
  const result = recognizeIntent(
    tokenize("Give me an overview of attendance"),
  );

  if (result.intent !== "summarize") {
    throw new Error("Longer phrase matching failed.");
  }
});
