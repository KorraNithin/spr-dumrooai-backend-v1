
function assertEquals(actual: unknown, expected: unknown) {
  if (!Object.is(actual, expected)) {
    throw new Error(
      `Expected: ${String(expected)}\nActual: ${String(actual)}`
    );
  }
}

import { tokenize } from "../supabase/functions/query-engine/core/tokenizer.ts";
import { extractSchoolName } from "../supabase/functions/query-engine/core/entity-resolver.ts";

Deno.test("Extract exact school name", () => {
  const input = "Show Emma C Attales";

  const result = extractSchoolName(tokenize(input));

  assertEquals(result, "Emma C Attales");
});

Deno.test("Extract school name from details request", () => {
  const input = "Give me details of Emma";

  const result = extractSchoolName(tokenize(input));

  assertEquals(result, "Emma");
});

Deno.test("Extract school name from find request", () => {
  const input = "Find Emma school";

  const result = extractSchoolName(tokenize(input));

  assertEquals(result, "Emma");
});

Deno.test("Extract school name from fetch request", () => {
  const input = "Fetch records for Emma C Attales";

  const result = extractSchoolName(tokenize(input));

  assertEquals(result, "Emma C Attales");
});

Deno.test("Extract school name from information request", () => {
  const input = "Get information about Emma school";

  const result = extractSchoolName(tokenize(input));

  assertEquals(result, "Emma");
});

Deno.test("Extract school name from tell request", () => {
  const input = "Tell me about Emma";

  const result = extractSchoolName(tokenize(input));

  assertEquals(result, "Emma");
});

Deno.test("Preserve Elementary School in actual school name", () => {
  const input = "Show Emma Havens Young Elementary School";

  const result = extractSchoolName(tokenize(input));

  assertEquals(
    result,
    "Emma Havens Young Elementary School",
  );
});

Deno.test("Preserve High School in actual school name", () => {
  const input = "Show Lincoln High School";

  const result = extractSchoolName(tokenize(input));

  assertEquals(result, "Lincoln High School");
});

Deno.test("Handle punctuation", () => {
  const input = "Please show me Emma C Attales!";

  const result = extractSchoolName(tokenize(input));

  assertEquals(result, "Emma C Attales");
});

Deno.test("Return null for an empty request", () => {
  const input = "Show me";

  const result = extractSchoolName(tokenize(input));

  assertEquals(result, null);
});

Deno.test("Handle lowercase school names", () => {
  const input = "show emma c attales";

  const result = extractSchoolName(tokenize(input));

  assertEquals(result, "emma c attales");
});

Deno.test("Handle different request wording", () => {
  const input = "I want to see Emma C Attales";

  const result = extractSchoolName(tokenize(input));

  assertEquals(result, "Emma C Attales");
});
