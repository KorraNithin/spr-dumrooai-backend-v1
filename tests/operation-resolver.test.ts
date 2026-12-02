
import { tokenize } from "../supabase/functions/query-engine/core/tokenizer.ts";
import { resolveOperation } from "../supabase/functions/query-engine/core/operation-resolver.ts";

Deno.test("identifies retrieval as the default operation", () => {
  const result = resolveOperation(
    tokenize("Show enrollment"),
  );

  if (result.type !== "retrieve") {
    throw new Error("Retrieval operation was not identified.");
  }
});

Deno.test("identifies existence questions", () => {
  const result = resolveOperation(
    tokenize("Does this school have enrollment data?"),
  );

  if (result.type !== "existence") {
    throw new Error("Existence operation was not identified.");
  }
});

Deno.test("identifies greater-than conditions", () => {
  const result = resolveOperation(
    tokenize("Show schools with more than 500 students"),
  );

  if (
    result.type !== "condition" ||
    result.condition?.operator !== "greater_than" ||
    result.condition.value !== 500
  ) {
    throw new Error("Greater-than condition was not identified.");
  }
});

Deno.test("identifies less-than conditions", () => {
  const result = resolveOperation(
    tokenize("Show schools with fewer than 300 students"),
  );

  if (
    result.type !== "condition" ||
    result.condition?.operator !== "less_than" ||
    result.condition.value !== 300
  ) {
    throw new Error("Less-than condition was not identified.");
  }
});

Deno.test("identifies greater-than-or-equal conditions", () => {
  const result = resolveOperation(
    tokenize("Show schools with at least 500 students"),
  );

  if (
    result.type !== "condition" ||
    result.condition?.operator !== "greater_than_or_equal" ||
    result.condition.value !== 500
  ) {
    throw new Error("Greater-than-or-equal condition failed.");
  }
});

Deno.test("identifies less-than-or-equal conditions", () => {
  const result = resolveOperation(
    tokenize("Show schools with at most 300 students"),
  );

  if (
    result.type !== "condition" ||
    result.condition?.operator !== "less_than_or_equal" ||
    result.condition.value !== 300
  ) {
    throw new Error("Less-than-or-equal condition failed.");
  }
});

Deno.test("reports a missing comparison value", () => {
  const result = resolveOperation(
    tokenize("Show schools with more than students"),
  );

  if (
    result.type !== "condition" ||
    result.condition !== null ||
    result.issues.length === 0
  ) {
    throw new Error("Missing comparison value was not detected.");
  }
});
