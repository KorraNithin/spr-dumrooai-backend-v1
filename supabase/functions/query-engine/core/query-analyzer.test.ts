
import { analyzeQuery } from "./query-analyzer.ts";
import type {
  Metadata,
  Metric,
  StudentGroup,
} from "../shared/types.ts";

const metrics: Metric[] = [
  {
    table_name: "enrollment",
    field: "total_students",
    label: "Total Students",
    unit: "students",
    description: "Total student enrollment",
    source_sheet: null,
    source_column: null,
  },
];

const studentGroups: StudentGroup[] = [
  {
    code: "hispanic_students",
    label: "Hispanic",
    category: "race",
    sort: 1,
    aliases: ["Latino", "Latina"],
  },
];

const metadata: Metadata = {
  metrics,
  studentGroups,
  loadedAt: Date.now(),
};

Deno.test("integrates all query understanding modules", () => {
  const result = analyzeQuery(
    "Show total students for Hispanic students in 2024",
    metadata,
  );

  if (result.intent.intent !== "retrieve") {
    throw new Error("Intent recognition failed.");
  }

  if (result.entities.metrics[0]?.field !== "total_students") {
    throw new Error("Metric resolution failed.");
  }

  if (
    result.entities.studentGroups[0]?.code !==
    "hispanic_students"
  ) {
    throw new Error("Student group resolution failed.");
  }
});

Deno.test("preserves the original user question", () => {
  const input = "  SHOW   TOTAL STUDENTS  ";

  const result = analyzeQuery(input, metadata);

  if (result.originalText !== input) {
    throw new Error("Original input was not preserved.");
  }
});

Deno.test("handles an unsupported request", () => {
  const result = analyzeQuery(
    "Hello, how are you?",
    metadata,
  );

  if (result.intent.intent !== "unknown") {
    throw new Error("Unsupported intent was not handled.");
  }

  if (result.entities.metrics.length !== 0) {
    throw new Error("Unexpected metric was resolved.");
  }
});

Deno.test("handles a request without student groups", () => {
  const result = analyzeQuery(
    "Show total students",
    metadata,
  );

  if (result.entities.studentGroups.length !== 0) {
    throw new Error("Unexpected student group was resolved.");
  }
});



Deno.test("analyzes an existence question", () => {
  const analysis = analyzeQuery(
    "Does Emma C Attales have enrollment data?",
    metadata,
  );

  if (analysis.operation.type !== "existence") {
    throw new Error("Existence operation was not resolved.");
  }

  if (analysis.entities.schoolName !== "Emma C Attales") {
    throw new Error(
      `School name extraction failed: ${analysis.entities.schoolName}`,
    );
  }

  if (analysis.entities.metrics.length === 0) {
    throw new Error("Enrollment metric was not resolved.");
  }
});

Deno.test("analyzes a numeric condition question", () => {
  const analysis = analyzeQuery(
    "Does Emma C Attales have more than 500 students?",
    metadata,
  );

  if (analysis.operation.type !== "condition") {
    throw new Error("Condition operation was not resolved.");
  }

  if (analysis.operation.condition?.value !== 500) {
    throw new Error("Condition value was not extracted.");
  }

  if (analysis.entities.schoolName !== "Emma C Attales") {
    throw new Error("School name was not extracted.");
  }
});
