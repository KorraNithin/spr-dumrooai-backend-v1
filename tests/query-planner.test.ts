
import { analyzeQuery } from "../supabase/functions/query-engine/core/query-analyzer.ts";
import { createQueryPlan } from "../supabase/functions/query-engine/core/query-planner.ts";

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
  {
    table_name: "assessment",
    field: "ela_proficiency",
    label: "ELA Proficiency",
    unit: "%",
    description: "ELA proficiency rate",
    source_sheet: null,
    source_column: null,
  },
];

const studentGroups: StudentGroup[] = [
  {
    code: "hispanic_students",
    label: "Hispanic",
    category: "race",
    sort: 1,
    aliases: ["Latino", "Latina"],
  },
];

const metadata: Metadata = {
  datasets: [
    {
      table_name: "enrollment",
      label: "Enrollment",
      aliases: ["enrollment", "student enrollment"],
    },
    {
      table_name: "assessment",
      label: "Assessment",
      aliases: ["assessment", "assessments", "ELA proficiency"],
    },
  ],
  metrics,
  studentGroups,
  loadedAt: Date.now(),
};

Deno.test("creates a valid query plan", () => {
  const analysis = analyzeQuery(
    "Show total students for Hispanic students in 2024",
    metadata,
  );

  const plan = createQueryPlan(analysis, 695);

  if (!plan.ready) {
    throw new Error(`Plan is not ready: ${plan.issues.join(", ")}`);
  }

  if (plan.intent !== "retrieve") {
    throw new Error("Incorrect intent in query plan.");
  }

  if (plan.organization_id !== 695) {
    throw new Error("Organization ID is incorrect.");
  }

  if (plan.metrics[0]?.field !== "total_students") {
    throw new Error("Metric is incorrect.");
  }

  if (plan.student_groups[0]?.code !== "hispanic_students") {
    throw new Error("Student group is incorrect.");
  }

  if (plan.years.length !== 1 || plan.years[0] !== 2024) {
    throw new Error("Requested year was not extracted.");
  }
});

Deno.test("defaults to all years when no year is specified", () => {
  const analysis = analyzeQuery(
    "Show total students",
    metadata,
  );

  const plan = createQueryPlan(analysis, 695);

  if (plan.year_mode !== "all" || plan.years.length !== 0) {
    throw new Error("All-years default failed.");
  }
});

Deno.test("identifies multiple source tables", () => {
  const analysis = analyzeQuery(
    "Show total students and ELA proficiency",
    metadata,
  );

  const plan = createQueryPlan(analysis, 695);

  if (
    plan.source_tables.length !== 2 ||
    !plan.source_tables.includes("enrollment") ||
    !plan.source_tables.includes("assessment")
  ) {
    throw new Error("Source table identification failed.");
  }
});

Deno.test("rejects an invalid organization ID", () => {
  const analysis = analyzeQuery(
    "Show total students",
    metadata,
  );

  const plan = createQueryPlan(analysis, 0);

  if (plan.ready) {
    throw new Error("Invalid organization ID was accepted.");
  }
});

Deno.test("does not create an executable plan for unknown intent", () => {
  const analysis = analyzeQuery(
    "Hello there",
    metadata,
  );

  const plan = createQueryPlan(analysis, 695);

  if (plan.ready) {
    throw new Error("Unknown intent was accepted.");
  }
});


Deno.test("creates a valid school overview plan", () => {
  const analysis = analyzeQuery(
    "Show Emma C Attales",
    metadata,
  );

  const plan = createQueryPlan(analysis, 695);

  if (!plan.ready) {
    throw new Error(
      `School overview plan failed: ${plan.issues.join(", ")}`,
    );
  }

  if (plan.operation.type !== "school_overview") {
    throw new Error("Incorrect operation.");
  }

  if (plan.source_tables.length !== 8) {
    throw new Error("Expected all eight school datasets.");
  }

  if (plan.metrics.length !== 0) {
    throw new Error("Overview should not require metrics.");
  }
});