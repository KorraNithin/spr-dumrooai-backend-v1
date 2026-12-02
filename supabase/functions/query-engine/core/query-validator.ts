
import type { QueryPlan } from "./query-planner.ts";

const ALLOWED_TABLES = new Set([
  "school_profile",
  "enrollment",
  "assessment",
  "attendance_discipline",
  "federal_rating",
  "growth",
  "hs_graduation_college",
  "staff",
]);

const ALLOWED_OPERATIONS = new Set([
  "retrieve",
  "existence",
  "condition",
  "school_overview",
]);

const ALLOWED_CONDITION_OPERATORS = new Set([
  "equals",
  "greater_than",
  "less_than",
  "greater_than_or_equal",
  "less_than_or_equal",
]);

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateQueryPlan(
  plan: QueryPlan,
): ValidationResult {
  const errors: string[] = [];

  // 1. Check planner issues.
  if (!plan.ready) {
    errors.push(...plan.issues);
  }

  // 2. Validate organization.
  if (
    !Number.isSafeInteger(plan.organization_id) ||
    plan.organization_id <= 0
  ) {
    errors.push("Invalid organization ID.");
  }

  // 3. Validate intent.
  if (plan.intent === "unknown") {
    errors.push("Unknown query intent.");
  }

  // 4. Validate operation.
  if (!ALLOWED_OPERATIONS.has(plan.operation.type)) {
    errors.push(
      `Unsupported operation: ${plan.operation.type}`,
    );
  }

  // 5. Validate operation-specific requirements.
  if (plan.operation.type === "condition") {
    const condition = plan.operation.condition;

    if (!condition) {
      errors.push(
        "A condition operation requires a comparison condition.",
      );
    } else {
      if (
        !ALLOWED_CONDITION_OPERATORS.has(condition.operator)
      ) {
        errors.push("Unsupported condition operator.");
      }

      if (!Number.isFinite(condition.value)) {
        errors.push("Condition value must be a valid number.");
      }
    }
  }

  if (plan.operation.type === "existence") {
    if (plan.datasets.length === 0) {
      errors.push(
        "At least one dataset is required for an existence query.",
      );
    }
  } else if (
    plan.operation.type !== "school_overview" &&
    plan.metrics.length === 0
  ) {
    errors.push("At least one metric is required.");
  }

  // 6. Validate source tables.
  for (const table of plan.source_tables) {
    if (!ALLOWED_TABLES.has(table)) {
      errors.push(`Unsupported source table: ${table}`);
    }
  }

  // 7. Validate metrics.
  for (const metric of plan.metrics) {
    if (!ALLOWED_TABLES.has(metric.table_name)) {
      errors.push(
        `Unsupported metric table: ${metric.table_name}`,
      );
    }

    if (!metric.field.trim()) {
      errors.push("Metric field cannot be empty.");
    }
  }

  // 8. Validate datasets.
  for (const dataset of plan.datasets) {
    if (!ALLOWED_TABLES.has(dataset.table_name)) {
      errors.push(
        `Unsupported dataset table: ${dataset.table_name}`,
      );
    }
  }

  // 9. Validate requested years.
  for (const year of plan.years) {
    if (
      !Number.isInteger(year) ||
      year < 1900 ||
      year > 2100
    ) {
      errors.push(`Invalid year: ${year}`);
    }
  }

  // 10. Validate year mode.
  if (
    plan.year_mode !== "all" &&
    plan.year_mode !== "specific"
  ) {
    errors.push("Invalid year selection mode.");
  }

  if (
    plan.year_mode === "specific" &&
    plan.years.length === 0
  ) {
    errors.push(
      "Specific year mode requires at least one year.",
    );
  }

  if (
    plan.year_mode === "all" &&
    plan.years.length > 0
  ) {
    errors.push(
      "All-years mode cannot contain specific years.",
    );
  }

  return {
    valid: errors.length === 0,
    errors: [...new Set(errors)],
  };
}
