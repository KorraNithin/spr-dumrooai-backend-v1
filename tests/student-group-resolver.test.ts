
import { tokenize } from "../supabase/functions/query-engine/core/tokenizer.ts";
import { resolveStudentGroups } from "../supabase/functions/query-engine/core/student-group-resolver.ts";
import type { StudentGroup } from "../supabase/functions/query-engine/shared/types.ts";

const sampleGroups: StudentGroup[] = [
  {
  code: "hispanic_students",
  label: "Hispanic",
  category: "race",
  sort: 1,
  aliases: ["Latino", "Latina", "Hispanic students"],
},
  {
    code: "asian",
    label: "Asian",
    category: "race",
    sort: 2,
    aliases: ["Asian students"],
  },
  {
    code: "female",
    label: "Female",
    category: "gender",
    sort: 3,
    aliases: ["girls", "women"],
  },
];

Deno.test("resolves a group using its label", () => {
  const result = resolveStudentGroups(
    tokenize("Show Hispanic enrollment"),
    sampleGroups,
  );

  if (
    result.length !== 1 ||
    result[0].code !== "hispanic_students" ||
    result[0].matched_by !== "label"
  ) {
    throw new Error("Student group label resolution failed.");
  }
});

Deno.test("resolves a group using an alias", () => {
  const result = resolveStudentGroups(
    tokenize("Show enrollment for Latino students"),
    sampleGroups,
  );

  if (
    result.length !== 1 ||
    result[0].code !== "hispanic_students" ||
    result[0].matched_by !== "alias"
  ) {
    throw new Error("Student group alias resolution failed.");
  }
});

Deno.test("resolves a group using its code", () => {
  const result = resolveStudentGroups(
    tokenize("Show enrollment for hispanic_students"),
    sampleGroups,
  );

  if (
    result.length !== 1 ||
    result[0].code !== "hispanic_students" ||
    result[0].matched_by !== "code"
  ) {
    throw new Error("Student group code resolution failed.");
  }
});

Deno.test("resolves multiple student groups", () => {
  const result = resolveStudentGroups(
    tokenize("Compare Hispanic and Asian students"),
    sampleGroups,
  );

  if (result.length !== 2) {
    throw new Error(`Expected 2 groups, received ${result.length}`);
  }
});

Deno.test("does not match unrelated words", () => {
  const result = resolveStudentGroups(
    tokenize("Show school performance"),
    sampleGroups,
  );

  if (result.length !== 0) {
    throw new Error("Unexpected student group was matched.");
  }
});

Deno.test("does not duplicate a group", () => {
  const result = resolveStudentGroups(
    tokenize("Show Hispanic Latino students"),
    sampleGroups,
  );

  if (result.length !== 1) {
    throw new Error("Duplicate student group was returned.");
  }
});
