
import type { Metric } from "../shared/types.ts";

export interface ResolvedMetricPath {
  table: string;
  field: string;
  column: string;
  json_path: string[];
  is_jsonb: boolean;
}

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

const JSONB_COLUMNS: Record<string, Set<string>> = {
  school_profile: new Set([
    "arts", "courses", "flags", "narrative",
    "schedule", "social",
  ]),
  enrollment: new Set([
    "flags", "gender", "grades", "groups",
    "languages", "prek_k", "race", "time_status",
  ]),
  assessment: new Set([
    "ela", "flags", "math", "science",
  ]),
  attendance_discipline: new Set([
    "absence", "discipline", "flags",
    "hib_by_nature", "police",
  ]),
  federal_rating: new Set([
    "elp_detail", "flags", "groups", "indicators",
  ]),
  growth: new Set(["ela", "math"]),
  hs_graduation_college: new Set([
    "career", "college", "flags",
    "graduation", "postsecondary",
  ]),
  staff: new Set([
    "by_subject", "demographics", "education",
    "experience", "flags", "ratios",
    "retention", "staff_counts",
  ]),
};

export function resolveMetricPath(
  metric: Pick<
    Metric,
    "table_name" | "field" | "label" | "unit" | "description"
  >,
): ResolvedMetricPath {
  const table = metric.table_name;
  const field = metric.field;

  if (!ALLOWED_TABLES.has(table)) {
    throw new Error(`Unsupported metric table: ${table}`);
  }

  if (!field || !field.trim()) {
    throw new Error("Metric field cannot be empty.");
  }

  const segments = field.split(".");

  if (segments.some((segment) => segment.length === 0)) {
    throw new Error(`Invalid metric path: ${field}`);
  }

  const jsonbColumns = JSONB_COLUMNS[table];

  const jsonbIndex = segments.findIndex(
    (segment) => jsonbColumns.has(segment),
  );

  if (jsonbIndex === -1) {
    return {
      table,
      field,
      column: field,
      json_path: [],
      is_jsonb: false,
      
    };
  }

  if (jsonbIndex !== 0) {
    throw new Error(
      `Invalid JSONB path: ${table}.${field}`,
    );
  }

  return {
    table,
    field,
    column: segments[0],
    json_path: segments.slice(1),
    is_jsonb: true,
    
  };
}
