
import { resolveMetricPath } from "../supabase/functions/query-engine/core/metric-path-resolver.ts";
import type { Metric } from "../supabase/functions/query-engine/shared/types.ts";

function createMetric(
  table_name: string,
  field: string,
): Metric {
  return {
    table_name,
    field,
    label: field,
    unit: null,
    description: null,
    source_sheet: null,
    source_column: null,
  };
}

Deno.test("resolves a direct database column", () => {
  const result = resolveMetricPath(
    createMetric("enrollment", "total_students"),
  );

  if (result.is_jsonb || result.column !== "total_students") {
    throw new Error("Direct column resolution failed.");
  }
});

Deno.test("resolves a single-level JSONB path", () => {
  const result = resolveMetricPath(
    createMetric("enrollment", "gender.female"),
  );

  if (
    !result.is_jsonb ||
    result.column !== "gender" ||
    result.json_path[0] !== "female"
  ) {
    throw new Error("Single-level JSONB resolution failed.");
  }
});

Deno.test("resolves a nested JSONB path", () => {
  const result = resolveMetricPath(
    createMetric("assessment", "ela.ALL.groups.hispanic"),
  );

  if (
    result.column !== "ela" ||
    result.json_path.join(".") !== "ALL.groups.hispanic"
  ) {
    throw new Error("Nested JSONB resolution failed.");
  }
});

Deno.test("resolves enrollment grade paths", () => {
  const result = resolveMetricPath(
    createMetric("enrollment", "grades.05"),
  );

  if (
    result.column !== "grades" ||
    result.json_path.join(".") !== "05"
  ) {
    throw new Error("Grade path resolution failed.");
  }
});

Deno.test("rejects unsupported tables", () => {
  let rejected = false;

  try {
    resolveMetricPath(
      createMetric("unknown_table", "some_field"),
    );
  } catch {
    rejected = true;
  }

  if (!rejected) {
    throw new Error("Unsupported table was accepted.");
  }
});

Deno.test("rejects empty JSONB path segments", () => {
  let rejected = false;

  try {
    resolveMetricPath(
      createMetric("assessment", "ela..groups"),
    );
  } catch {
    rejected = true;
  }

  if (!rejected) {
    throw new Error("Invalid path was accepted.");
  }
});
