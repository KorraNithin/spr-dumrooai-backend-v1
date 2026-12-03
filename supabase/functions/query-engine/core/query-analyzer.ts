
import { resolveOperation } from "./operation-resolver.ts";
import { normalizeInput } from "./input-normalizer.ts";
import { tokenize } from "./tokenizer.ts";
import { recognizeIntent } from "./intent-recognizer.ts";
import { extractSchoolContext } from "./entity-resolver.ts";
import { resolveMetrics } from "./metric-resolver.ts";
import { resolveDatasets } from "./dataset-resolver.ts";
import { resolveStudentGroups } from "./student-group-resolver.ts";

import type { Metadata } from "../shared/types.ts";

const SCHOOL_OVERVIEW_COMMANDS = [
  "details",
  "detail",
  "details of",
  "details about",
  "give me details",
  "give me information",
  "information about",
  "tell me about",
  "what do you know about",
  "complete profile",
  "complete profile of",
  "school details",
  "school information",
  "overview of",
  "give me an overview",
];

export function analyzeQuery(input: string, metadata: Metadata) {
  const normalizedInput = normalizeInput(input);

  const tokens = tokenize(normalizedInput.normalizedText);

  const intent = recognizeIntent(tokens);

  let operation = resolveOperation(tokens);

  const metrics = resolveMetrics(tokens, metadata.metrics);

  const datasets = resolveDatasets(tokens, metadata.datasets);

  const recognizedPhrases = [
    ...metrics.map((metric) => metric.matched_phrase),
    ...datasets.map((dataset) => dataset.matched_phrase),
    ...SCHOOL_OVERVIEW_COMMANDS,
  ];

 const schoolContext = extractSchoolContext(
  tokens,
  recognizedPhrases,
);

const schoolName = schoolContext.schoolName;

  const studentGroups = resolveStudentGroups(
    tokens,
    metadata.studentGroups,
  );

  // A school name without a requested metric or dataset
  // represents a complete school overview request.
  if (
    operation.type === "retrieve" &&
    schoolName &&
    metrics.length === 0 &&
    datasets.length === 0
  ) {
    operation = {
      type: "school_overview",
      condition: null,
      issues: [],
    };
  }

  return {
    originalText: normalizedInput.originalText,
    normalizedText: normalizedInput.normalizedText,
    matchText: normalizedInput.matchText,
    tokens,
    intent,
    operation,
    entities: {
      schoolName,
      metrics,
      locationName: schoolContext.locationName,
  locationType: schoolContext.locationType,
      datasets,
      studentGroups,
    },
  };
}
