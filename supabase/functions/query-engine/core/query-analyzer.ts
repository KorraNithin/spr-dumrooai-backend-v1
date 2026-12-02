import { resolveOperation } from "./operation-resolver.ts";
import { normalizeInput } from "./input-normalizer.ts";
import { tokenize } from "./tokenizer.ts";
import { recognizeIntent } from "./intent-recognizer.ts";
import { extractSchoolName } from "./entity-resolver.ts";
import { resolveMetrics } from "./metric-resolver.ts";
import { resolveStudentGroups } from "./student-group-resolver.ts";

import type { Metadata } from "../shared/types.ts";


export function analyzeQuery(input: string, metadata: Metadata) {
  // Step 1: Normalize the user's input.
  const normalizedInput = normalizeInput(input);

  // Step 2: Convert the normalized input into tokens.
  const tokens = tokenize(normalizedInput.normalizedText);

  // Step 3: Identify the user's intent.
  const intent = recognizeIntent(tokens);

  // Step 4: Identify the requested operation.
  const operation = resolveOperation(tokens);

  // Step 5: Identify metrics before extracting the school name.
  const metrics = resolveMetrics(tokens, metadata.metrics);

  // Step 6: Extract the school name while excluding matched metric phrases.
  const schoolName = extractSchoolName(
    tokens,
    metrics.map((metric) => metric.matched_phrase),
  );

  // Step 7: Resolve student groups.
  const studentGroups = resolveStudentGroups(
    tokens,
    metadata.studentGroups,
  );

  // Step 8: Return the complete analysis.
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
      studentGroups,
    },
  };
}

