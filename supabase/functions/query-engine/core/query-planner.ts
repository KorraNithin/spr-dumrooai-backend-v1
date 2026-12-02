
import type { analyzeQuery } from "./query-analyzer.ts";

type AnalyzedQuery = ReturnType<typeof analyzeQuery>;

const ALL_SCHOOL_DATA_TABLES = [
  "school_profile",
  "enrollment",
  "assessment",
  "attendance_discipline",
  "federal_rating",
  "growth",
  "hs_graduation_college",
  "staff",
];

export interface QueryPlan {
  intent: AnalyzedQuery["intent"]["intent"];
  operation: AnalyzedQuery["operation"];
  organization_id: number;
  metrics: AnalyzedQuery["entities"]["metrics"];
  datasets: AnalyzedQuery["entities"]["datasets"];
  student_groups: AnalyzedQuery["entities"]["studentGroups"];
  years: number[];
  year_mode: "all" | "specific";
  source_tables: string[];
  order_by: {
    field: "year";
    direction: "desc";
  };
  ready: boolean;
  issues: string[];
}

export function createQueryPlan(
  analysis: AnalyzedQuery,
  organizationId: number,
): QueryPlan {
  const issues: string[] = [];

  // 1. Validate organization context.
  if (
    !Number.isSafeInteger(organizationId) ||
    organizationId <= 0
  ) {
    issues.push("A valid organization ID is required.");
  }

  // 2. Validate recognized intent.
  if (analysis.intent.intent === "unknown") {
    issues.push("The requested operation could not be identified.");
  }

  // 3. Include operation-specific issues.
  issues.push(...analysis.operation.issues);

  // 4. Validate required entities according to operation.
  switch (analysis.operation.type) {
    case "existence":
      if (analysis.entities.datasets.length === 0) {
        issues.push("No supported dataset was identified.");
      }
      break;

    case "school_overview":
      // A school overview does not require metrics or datasets.
      break;

    default:
      if (analysis.entities.metrics.length === 0) {
        issues.push("No supported metric was identified.");
      }
  }

  // 5. Extract explicitly requested years.
  const years = [
    ...new Set(
      analysis.tokens
        .filter((token) => token.type === "number")
        .filter((token) => token.value.length === 4)
        .map((token) => Number(token.value))
        .filter(
          (year) =>
            Number.isInteger(year) &&
            year >= 1900 &&
            year <= 2100,
        ),
    ),
  ].sort((a, b) => b - a);

  // 6. Determine required database tables.
  let sourceTables: string[];

  if (analysis.operation.type === "school_overview") {
    sourceTables = [...ALL_SCHOOL_DATA_TABLES];
  } else if (analysis.operation.type === "existence") {
    sourceTables = [
      ...new Set(
        analysis.entities.datasets.map(
          (dataset) => dataset.table_name,
        ),
      ),
    ];
  } else {
    sourceTables = [
      ...new Set(
        analysis.entities.metrics.map(
          (metric) => metric.table_name,
        ),
      ),
    ];
  }

  return {
    intent: analysis.intent.intent,
    operation: analysis.operation,
    organization_id: organizationId,
    metrics: analysis.entities.metrics,
    datasets: analysis.entities.datasets,
    student_groups: analysis.entities.studentGroups,
    years,
    year_mode: years.length > 0 ? "specific" : "all",
    source_tables: sourceTables,
    order_by: {
      field: "year",
      direction: "desc",
    },
    ready: issues.length === 0,
    issues: [...new Set(issues)],
  };
}
