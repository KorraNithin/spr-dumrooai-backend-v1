
import { analyzeQuery } from "../supabase/functions/query-engine/core/query-analyzer.ts";
import { createQueryPlan } from "../supabase/functions/query-engine/core/query-planner.ts";
import { extractMetricValues } from "../supabase/functions/query-engine/core/query-executor.ts";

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
    description: null,
    source_sheet: null,
    source_column: null,
  },
{
  table_name: "assessment",
  field: "ela.ALL.groups.hispanic.met",
  label: "Hispanic ELA proficiency",
  unit: "%",
  description: null,
  source_sheet: null,
  source_column: null,
},

  {
    table_name: "enrollment",
    field: "gender.female",
    label: "Female",
    unit: "%",
    description: null,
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
    {
      table_name: "assessment",
      label: "Assessment",
      aliases: ["assessment", "assessments", "test results"],
    },
  ],
  metrics,
  studentGroups,
  loadedAt: Date.now(),
};

function createPlan(query: string, years: number[] = []) {
  const analysis = analyzeQuery(query, metadata);
  const plan = createQueryPlan(analysis, 695);

  plan.years = years;
  plan.year_mode = years.length > 0 ? "specific" : "all";

  return plan;
}

const datasets = {
  enrollment: [
    {
      year: 2024,
      total_students: 405,
      gender: {
        female: 51,
        male: 49,
      },
    },
    {
      year: 2023,
      total_students: 390,
      gender: {
        female: 50,
        male: 50,
      },
    },
  ],

  assessment: [
    {
      year: 2024,
      ela: {
        ALL: {
          groups: {
            hispanic: {
              met: 42.5,
            },
          },
        },
      },
    },
  ],
};

Deno.test("extracts a direct database column", () => {
  const plan = createPlan("Show total students");

  const results = extractMetricValues(plan, datasets);

  if (
    results.length !== 2 ||
    results[0].value !== 405 ||
    results[0].found !== true
  ) {
    throw new Error("Direct metric extraction failed.");
  }
});

Deno.test("extracts a single-level JSONB value", () => {
  const plan = createPlan("Show female");

  const results = extractMetricValues(plan, datasets);

  if (
    results.length !== 2 ||
    results[0].value !== 51 ||
    results[0].found !== true
  ) {
    throw new Error("JSONB extraction failed.");
  }
});

Deno.test("filters results by requested year", () => {
  const plan = createPlan("Show total students", [2024]);

  const results = extractMetricValues(plan, datasets);

  if (
    results.length !== 1 ||
    results[0].year !== 2024
  ) {
    throw new Error("Year filtering failed.");
  }
});

Deno.test("returns all years when no year is requested", () => {
  const plan = createPlan("Show total students");

  const results = extractMetricValues(plan, datasets);

  if (results.length !== 2) {
    throw new Error("All-years extraction failed.");
  }
});

Deno.test("identifies missing JSONB keys", () => {
  const plan = createPlan("Show female");

  const incompleteDatasets = {
    enrollment: [
      {
        year: 2024,
        total_students: 405,
        gender: {
          male: 49,
        },
      },
    ],
  };

  const results = extractMetricValues(
    plan,
    incompleteDatasets,
  );

  if (
    results.length !== 1 ||
    results[0].found !== false
  ) {
    throw new Error("Missing JSONB key was not detected.");
  }
});


Deno.test("extracts deeply nested JSONB values", () => {
  const plan = createPlan(
    "Show Hispanic ELA proficiency",
  );

  const results = extractMetricValues(plan, datasets);

  if (
    results.length !== 1 ||
    results[0].value !== 42.5 ||
    results[0].year !== 2024 ||
    results[0].found !== true
  ) {
    throw new Error(
      `Nested JSONB extraction failed: ${JSON.stringify(results)}`,
    );
  }
});


Deno.test("distinguishes null values from missing JSONB keys", () => {
  const plan = createPlan("Show female");

  const nullDatasets = {
    enrollment: [
      {
        year: 2024,
        gender: {
          female: null,
        },
      },
    ],
  };

  const results = extractMetricValues(plan, nullDatasets);

  if (
    results.length !== 1 ||
    results[0].found !== true ||
    results[0].value_available !== false ||
    results[0].value !== null
  ) {
    throw new Error("Null value handling failed.");
  }
});

Deno.test("identifies missing database columns", () => {
  const plan = createPlan("Show total students");

  const incompleteDatasets = {
    enrollment: [
      {
        year: 2024,
      },
    ],
  };

  const results = extractMetricValues(
    plan,
    incompleteDatasets,
  );

  if (
    results.length !== 1 ||
    results[0].found !== false ||
    results[0].value_available !== false
  ) {
    throw new Error("Missing database column was not detected.");
  }
});

Deno.test("preserves valid zero values", () => {
  const plan = createPlan("Show total students");

  const zeroDatasets = {
    enrollment: [
      {
        year: 2024,
        total_students: 0,
      },
    ],
  };

  const results = extractMetricValues(plan, zeroDatasets);

  if (
    results.length !== 1 ||
    results[0].value !== 0 ||
    results[0].found !== true ||
    results[0].value_available !== true
  ) {
    throw new Error("Zero value handling failed.");
  }
});


import {
  checkDatasetExistence,
} from "../supabase/functions/query-engine/core/query-executor.ts";

import type { QueryPlan } from "../supabase/functions/query-engine/core/query-planner.ts";

const existencePlan = {
  intent: "retrieve",
  operation: {
    type: "existence",
    condition: null,
    issues: [],
  },
  organization_id: 695,
  metrics: [],
  datasets: [
    {
      table_name: "enrollment",
      label: "Enrollment",
      matched_phrase: "enrollment",
    },
  ],
  student_groups: [],
  years: [],
  year_mode: "all",
  source_tables: ["enrollment"],
  order_by: {
    field: "year",
    direction: "desc",
  },
  ready: true,
  issues: [],
} as unknown as QueryPlan;

Deno.test("detects available dataset records", () => {
  const results = checkDatasetExistence(
    existencePlan,
    {
      enrollment: [
        { year: 2024, total_students: 500 },
        { year: 2023, total_students: 450 },
      ],
    },
  );

  if (!results[0].available) {
    throw new Error("Dataset should be available.");
  }

  if (results[0].record_count !== 2) {
    throw new Error("Expected two records.");
  }
});

Deno.test("detects missing dataset records", () => {
  const results = checkDatasetExistence(
    existencePlan,
    {
      enrollment: [],
    },
  );

  if (results[0].available) {
    throw new Error("Empty dataset should be unavailable.");
  }

  if (results[0].record_count !== 0) {
    throw new Error("Expected zero records.");
  }
});

Deno.test("recognizes records even when metric values are null", () => {
  const results = checkDatasetExistence(
    existencePlan,
    {
      enrollment: [
        { year: 2024, total_students: null },
      ],
    },
  );

  if (!results[0].available) {
    throw new Error(
      "A record with null values should still count as existing data.",
    );
  }
});

Deno.test("filters records by requested academic years", () => {
  const plan = {
    ...existencePlan,
    years: [2024],
    year_mode: "specific" as const,
  };

  const results = checkDatasetExistence(
    plan,
    {
      enrollment: [
        { year: 2024, total_students: 500 },
        { year: 2023, total_students: 450 },
      ],
    },
  );

  if (results[0].record_count !== 1) {
    throw new Error("Expected only the 2024 record.");
  }
});

Deno.test("returns available years in descending order", () => {
  const results = checkDatasetExistence(
    existencePlan,
    {
      enrollment: [
        { year: 2022 },
        { year: 2024 },
        { year: 2023 },
      ],
    },
  );

  const expected = [2024, 2023, 2022];

  if (
    JSON.stringify(results[0].available_years) !==
    JSON.stringify(expected)
  ) {
    throw new Error("Available years are incorrect.");
  }
});

