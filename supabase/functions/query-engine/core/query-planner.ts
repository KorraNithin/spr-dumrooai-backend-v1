
import type { analyzeQuery } from "./query-analyzer.ts";

type AnalyzedQuery = ReturnType<typeof analyzeQuery>;

export interface QueryPlan {
  intent: AnalyzedQuery["intent"]["intent"];

  // The actual operation requested by the user.
  operation: AnalyzedQuery["operation"];

  organization_id: number;

  metrics: AnalyzedQuery["entities"]["metrics"];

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

  // 4. Validate metric resolution.
  if (analysis.entities.metrics.length === 0) {
    issues.push("No supported metric was identified.");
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
  const sourceTables = [
    ...new Set(
      analysis.entities.metrics.map(
        (metric) => metric.table_name,
      ),
    ),
  ];

  return {
    intent: analysis.intent.intent,

    operation: analysis.operation,

    organization_id: organizationId,

    metrics: analysis.entities.metrics,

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
