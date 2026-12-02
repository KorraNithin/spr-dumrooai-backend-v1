import { DATASETS } from "../shared/dataset-config.ts";

import type { Metadata } from "../shared/types.ts";

// Temporary static metric catalogue.
// We will populate this from the supported schema fields.
const METRICS: Metadata["metrics"] = [];

// No student-group database dependency.
const STUDENT_GROUPS: Metadata["studentGroups"] = [];

let metadataCache: Metadata | null = null;

const CACHE_DURATION = 5 * 60 * 1000;

export function loadMetadata(): Metadata {
  if (
    metadataCache &&
    Date.now() - metadataCache.loadedAt < CACHE_DURATION
  ) {
    return metadataCache;
  }

  metadataCache = {
    datasets: DATASETS,
    metrics: METRICS,
    studentGroups: STUDENT_GROUPS,
    loadedAt: Date.now(),
  };

  return metadataCache;
}