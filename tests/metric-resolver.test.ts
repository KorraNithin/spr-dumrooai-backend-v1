
import { tokenize } from "../supabase/functions/query-engine/core/tokenizer.ts";
import { resolveMetrics } from "../supabase/functions/query-engine/core/metric-resolver.ts";
import type { Metric } from "../supabase/functions/query-engine/shared/types.ts";

const sampleMetrics: Metric[] = [
  {
    table_name: "enrollment",
    field: "total_students",
    label: "Total Students",
    unit: "students",
    description: "Total student enrollment",
    source_sheet: null,
    source_column: null,
  },
  {
    table_name: "enrollment",
    field: "pct_econ_disadv",
    label: "Economically Disadvantaged",
    unit: "%",
    description: "Percentage of economically disadvantaged students",
    source_sheet: null,
    source_column: null,
  },
  {
    table_name: "attendance_discipline",
    field: "chronic_absenteeism",
    label: "Chronic Absenteeism",
    unit: "%",
    description: "Chronic absenteeism rate",
    source_sheet: null,
    source_column: null,
  },
];

Deno.test("resolves a metric using its label", () => {
  const result = resolveMetrics(
    tokenize("Show total students"),
    sampleMetrics,
  );

  if (
    result.length !== 1 ||
    result[0].field !== "total_students"
  ) {
    throw new Error("Metric label resolution failed.");
  }
});

Deno.test("resolves a metric using its database field", () => {
  const result = resolveMetrics(
    tokenize("Show pct_econ_disadv"),
    sampleMetrics,
  );

  if (
    result.length !== 1 ||
    result[0].field !== "pct_econ_disadv"
  ) {
    throw new Error("Database field resolution failed.");
  }
});

Deno.test("resolves multiple requested metrics", () => {
  const result = resolveMetrics(
    tokenize("Show total students and chronic absenteeism"),
    sampleMetrics,
  );

  if (result.length !== 2) {
    throw new Error(`Expected 2 metrics, received ${result.length}`);
  }
});

Deno.test("does not match unrelated words", () => {
  const result = resolveMetrics(
    tokenize("Tell me something interesting"),
    sampleMetrics,
  );

  if (result.length !== 0) {
    throw new Error("Unexpected metric was matched.");
  }
});

Deno.test("does not duplicate a metric when label and field both match", () => {
  const result = resolveMetrics(
    tokenize("Show total students total_students"),
    sampleMetrics,
  );

  if (result.length !== 1) {
    throw new Error("Duplicate metric was returned.");
  }
});
