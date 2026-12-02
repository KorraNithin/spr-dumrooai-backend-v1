
import { analyzeQuery } from "../supabase/functions/query-engine/core/query-analyzer.ts";
import { createQueryPlan } from "../supabase/functions/query-engine/core/query-planner.ts";
import { validateQueryPlan } from "../supabase/functions/query-engine/core/query-validator.ts";

import type {
  Metadata,
  Metric,
  StudentGroup,
} from "../supabase/functions/query-engine/shared/types.ts";

const metrics: Metric[] = [
  {
    table_name: "enrollment",
    field: "total_students",
    label: "Total Students",
    unit: "students",
    description: "Total student enrollment",
    source_sheet: null,
    source_column: null,
  },
];

const studentGroups: StudentGroup[] = [];

const metadata: Metadata = {
  datasets: [
    {
      table_name: "enrollment",
      label: "Enrollment",
      aliases: ["enrollment", "student enrollment"],
    },
  ],
  metrics,
  studentGroups,
  loadedAt: Date.now(),
};

function createValidPlan() {
  const analysis = analyzeQuery("Show total students", metadata);
  return createQueryPlan(analysis, 695);
}

Deno.test("accepts a valid query plan", () => {
  const result = validateQueryPlan(createValidPlan());

  if (!result.valid) {
    throw new Error(result.errors.join(", "));
  }
});

Deno.test("rejects an invalid organization ID", () => {
  const plan = createQueryPlan(
    analyzeQuery("Show total students", metadata),
    0,
  );

  const result = validateQueryPlan(plan);

  if (result.valid) {
    throw new Error("Invalid organization ID was accepted.");
  }
});

Deno.test("rejects unsupported source tables", () => {
  const plan = createValidPlan();

  plan.source_tables.push("unknown_table");

  const result = validateQueryPlan(plan);

  if (result.valid) {
    throw new Error("Unsupported table was accepted.");
  }
});

Deno.test("rejects empty metric fields", () => {
  const plan = createValidPlan();

  plan.metrics[0].field = "";

  const result = validateQueryPlan(plan);

  if (result.valid) {
    throw new Error("Empty metric field was accepted.");
  }
});

Deno.test("rejects invalid years", () => {
  const plan = createValidPlan();

  plan.years = [1800];
  plan.year_mode = "specific";

  const result = validateQueryPlan(plan);

  if (result.valid) {
    throw new Error("Invalid year was accepted.");
  }
});

Deno.test("rejects inconsistent year mode", () => {
  const plan = createValidPlan();

  plan.years = [2024];
  plan.year_mode = "all";

  const result = validateQueryPlan(plan);

  if (result.valid) {
    throw new Error("Inconsistent year mode was accepted.");
  }
});

Deno.test("accepts a school overview without metrics", () => {
  const analysis = analyzeQuery(
    "Show Emma C Attales",
    metadata,
  );

  const plan = createQueryPlan(analysis, 695);

  const result = validateQueryPlan(plan);

  if (!result.valid) {
    throw new Error(
      `School overview validation failed: ${result.errors.join(", ")}`,
    );
  }
});