import { supabase } from "./client.ts";

import type {
  Metadata,
  Metric,
  StudentGroup,
} from "../shared/types.ts";

// Keep metadata in memory for five minutes per function instance.
const CACHE_DURATION = 5 * 60 * 1000;

let metadataCache: Metadata | null = null;
let cachePromise: Promise<Metadata> | null = null;

export async function loadMetadata(): Promise<Metadata> {
  // Return cached metadata if it is still valid.
  if (
    metadataCache &&
    Date.now() - metadataCache.loadedAt < CACHE_DURATION
  ) {
    return metadataCache;
  }

  // Avoid duplicate database requests when multiple requests
  // arrive at the same time.
  if (cachePromise) {
    return cachePromise;
  }

  cachePromise = fetchMetadata();

  try {
    metadataCache = await cachePromise;
    return metadataCache;
  } finally {
    cachePromise = null;
  }
}

async function fetchMetadata(): Promise<Metadata> {
  const [metricsResult, groupsResult] = await Promise.all([
    supabase
      .from("metric_dictionary")
      .select(
        "table_name, field, label, unit, description, source_sheet, source_column",
      )
      .order("table_name")
      .order("field"),

    supabase
      .from("student_group")
      .select("code, label, category, sort, aliases")
      .order("sort"),
  ]);

  if (metricsResult.error) {
    throw new Error(
      `Failed to load metrics: ${metricsResult.error.message}`,
    );
  }

  if (groupsResult.error) {
    throw new Error(
      `Failed to load student groups: ${groupsResult.error.message}`,
    );
  }

  const metrics = (metricsResult.data ?? []) as Metric[];
  const studentGroups = (groupsResult.data ?? []) as StudentGroup[];

  if (metrics.length === 0 || studentGroups.length === 0) {
    throw new Error("Required metadata is missing from the database.");
  }

  return {
    metrics,
    studentGroups,
    loadedAt: Date.now(),
  };
}