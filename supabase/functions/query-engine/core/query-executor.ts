
import { resolveMetricPath } from "./metric-path-resolver.ts";
import { validateQueryPlan } from "./query-validator.ts";

import type { QueryPlan } from "./query-planner.ts";

export interface MetricResult {
  table: string;
  field: string;
  metric: string;
  year: number;
  value: unknown;

  // Whether the requested column or JSONB path exists.
  found: boolean;

  // Whether the path contains a usable, non-null value.
  value_available: boolean;
}

type DataRow = Record<string, unknown>;

type Datasets = Record<string, DataRow[]>;

interface ExtractedValue {
  value: unknown;
  found: boolean;
  value_available: boolean;
}

// Safely reads a direct column or a nested JSONB value.
function readMetricValue(
  row: DataRow,
  column: string,
  jsonPath: string[],
): ExtractedValue {
  if (!Object.prototype.hasOwnProperty.call(row, column)) {
    return {
      value: null,
      found: false,
      value_available: false,
    };
  }

  let value: unknown = row[column];

  // Traverse the JSONB path.
  for (const segment of jsonPath) {
    if (
      value === null ||
      typeof value !== "object" ||
      Array.isArray(value) ||
      !Object.prototype.hasOwnProperty.call(value, segment)
    ) {
      return {
        value: null,
        found: false,
        value_available: false,
      };
    }

    value = (value as Record<string, unknown>)[segment];
  }

  // The path exists, but its value is unavailable.
  if (value === null || value === undefined) {
    return {
      value: null,
      found: true,
      value_available: false,
    };
  }

  return {
    value,
    found: true,
    value_available: true,
  };
}

// Pure extraction logic: does not make database requests.
export function extractMetricValues(
  plan: QueryPlan,
  datasets: Datasets,
): MetricResult[] {
  const results: MetricResult[] = [];

  const requestedYears = new Set(plan.years);

  for (const metric of plan.metrics) {
    const resolved = resolveMetricPath(metric);

    const tableRows = datasets[resolved.table] ?? [];

    const matchingRows = tableRows.filter((row) => {
      if (plan.year_mode === "all") {
        return true;
      }

      return requestedYears.has(Number(row.year));
    });

    for (const row of matchingRows) {
      const year = Number(row.year);

      if (!Number.isInteger(year)) {
        continue;
      }

      const extracted = readMetricValue(
        row,
        resolved.column,
        resolved.json_path,
      );

      results.push({
        table: resolved.table,
        field: resolved.field,
        metric: metric.label,
        year,
        value: extracted.value,
        found: extracted.found,
        value_available: extracted.value_available,
      });
    }
  }

  return results.sort((a, b) => b.year - a.year);
}


export interface DatasetExistenceResult {
  table: string;
  available: boolean;
  record_count: number;
  available_years: number[];
}

export function checkDatasetExistence(
  plan: QueryPlan,
  datasets: Datasets,
): DatasetExistenceResult[] {
  const requestedYears = new Set(plan.years);

  return plan.source_tables.map((table) => {
    const rows = datasets[table] ?? [];

    // Apply year filtering only when specific years were requested.
    const matchingRows = rows.filter((row) => {
      if (plan.year_mode === "all") {
        return true;
      }

      return requestedYears.has(Number(row.year));
    });

    const availableYears = [
      ...new Set(
        matchingRows
          .map((row) => Number(row.year))
          .filter((year) => Number.isInteger(year)),
      ),
    ].sort((a, b) => b - a);

    return {
      table,
      available: matchingRows.length > 0,
      record_count: matchingRows.length,
      available_years: availableYears,
    };
  });
}


// Main execution function.

export async function executeQueryPlan(plan: QueryPlan) {
  const validation = validateQueryPlan(plan);

  if (!validation.valid) {
    throw new Error(
      `Invalid query plan: ${validation.errors.join("; ")}`,
    );
  }

  // Do not silently ignore unsupported student-group filters.
  if (plan.student_groups.length > 0) {
    throw new Error(
      "Student-group filtering is not supported by the current executor yet.",
    );
  }

  // Load the database layer only when execution is requested.
  const { fetchOrganizationData } = await import(
    "../database/query-executor.ts"
  );

  const organizationData = await fetchOrganizationData(
    plan.organization_id,
  );

  const datasets = organizationData.datasets as Datasets;

    // Handle complete school overview requests.
  if (plan.operation.type === "school_overview") {
    return {
      success: true,
      organization_id: plan.organization_id,
      intent: plan.intent,
      operation: "school_overview",
      message: "Complete school information retrieved successfully.",
      data: organizationData,
    };
  }

  // Handle existence questions.
  if (plan.operation.type === "existence") {
    const existenceResults = checkDatasetExistence(
      plan,
      datasets,
    );

    const available = existenceResults.every(
      (result) => result.available,
    );

    return {
      success: true,
      organization_id: plan.organization_id,
      intent: plan.intent,
      operation: "existence",
      available,
      message: available
        ? "The requested data is available."
        : "Some or all of the requested data is unavailable.",
      results: existenceResults,
    };
  }

  // Handle normal metric retrieval.
  if (plan.operation.type === "retrieve") {
    const results = extractMetricValues(plan, datasets);

    return {
      success: true,
      organization_id: plan.organization_id,
      intent: plan.intent,
      operation: "retrieve",
      results,
    };
  }

  throw new Error(
    `The ${plan.operation.type} operation is not supported by the current executor.`,
  );
}

