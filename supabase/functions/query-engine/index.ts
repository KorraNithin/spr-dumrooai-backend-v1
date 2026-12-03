
import {
  fetchOrganizationData,
  OrganizationNotFoundError,
} from "./database/query-executor.ts";

import { searchSchools } from "./database/organization-search.ts";
import { loadMetadata } from "./database/metadata-loader.ts";

import { analyzeQuery } from "./core/query-analyzer.ts";
import { createQueryPlan } from "./core/query-planner.ts";
import { executeQueryPlan } from "./core/query-executor.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonResponse(
  body: Record<string, unknown>,
  status: number,
) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  });
}



function clarificationResponse(
  searchResult: Awaited<ReturnType<typeof searchSchools>>,
) {
  return jsonResponse({
    success: false,
    requires_clarification: true,
    message: "Multiple schools found. Please select the correct school.",
    match_type: searchResult.match_type,
    has_more: searchResult.has_more,
    matches: searchResult.matches,
  }, 200);
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({
      success: false,
      message: "Method not allowed. Use POST.",
    }, 405);
  }

  try {
    let body: unknown;

    try {
      body = await req.json();
    } catch {
      return jsonResponse({
        success: false,
        message: "Invalid JSON request body.",
      }, 400);
    }

    if (
      typeof body !== "object" ||
      body === null ||
      Array.isArray(body)
    ) {
      return jsonResponse({
        success: false,
        message: "Request body must be a JSON object.",
      }, 400);
    }

    const requestBody = body as Record<string, unknown>;

    // ---------------------------------------------
    // FLOW 1: Natural-language query
    // ---------------------------------------------

    if ("prompt" in requestBody) {
      const prompt = requestBody.prompt;

      if (
        typeof prompt !== "string" ||
        !prompt.trim() ||
        prompt.trim().length > 1000
      ) {
        return jsonResponse({
          success: false,
          message: "Prompt must be a non-empty string of at most 1000 characters.",
        }, 400);
      }

      // Load metadata required by the NLP engine.
      const metadata = loadMetadata();

      // Analyze the user's natural-language question.
      
const analysis = analyzeQuery(prompt, metadata);

// ---------------------------------------------
// COMPARISON FLOW: Resolve two schools
// ---------------------------------------------

if (analysis.intent.intent === "compare") {
  const {
    schoolA,
    schoolB,
    comparisonIssues,
  } = analysis.entities;

  if (
    !schoolA?.schoolName ||
    !schoolB?.schoolName ||
    comparisonIssues.length > 0
  ) {
    return jsonResponse({
      success: false,
      message: "I couldn't identify both schools. Please provide two school names separated by 'and' or 'vs'.",
      issues: comparisonIssues,
    }, 400);
  }

  // Resolve both schools independently.
  const [searchA, searchB] = await Promise.all([
    searchSchools(schoolA.schoolName, {
      locationName: schoolA.locationName,
      locationType: schoolA.locationType,
    }),
    searchSchools(schoolB.schoolName, {
      locationName: schoolB.locationName,
      locationType: schoolB.locationType,
    }),
  ]);

  // Check whether either school is missing.
  const missingSchools = [];

  if (searchA.matches.length === 0) {
    missingSchools.push({
      side: "schoolA",
      requested_name: schoolA.schoolName,
    });
  }

  if (searchB.matches.length === 0) {
    missingSchools.push({
      side: "schoolB",
      requested_name: schoolB.schoolName,
    });
  }

  if (missingSchools.length > 0) {
    return jsonResponse({
      success: false,
      message: "One or both schools could not be found. Please check the school names and locations.",
      missing_schools: missingSchools,
    }, 404);
  }

  // Identify ambiguous school matches independently.
  const ambiguities = [];

  if (searchA.matches.length > 1 || searchA.has_more) {
    ambiguities.push({
      side: "schoolA",
      requested_name: schoolA.schoolName,
      match_type: searchA.match_type,
      has_more: searchA.has_more,
      matches: searchA.matches,
    });
  }

  if (searchB.matches.length > 1 || searchB.has_more) {
    ambiguities.push({
      side: "schoolB",
      requested_name: schoolB.schoolName,
      match_type: searchB.match_type,
      has_more: searchB.has_more,
      matches: searchB.matches,
    });
  }

  if (ambiguities.length > 0) {
    return jsonResponse({
      success: false,
      requires_clarification: true,
      message: "Please clarify which schools you want to compare.",
      ambiguities,
    }, 200);
  }

  // Both schools have been uniquely resolved.
  const schoolARecord = searchA.matches[0];
  const schoolBRecord = searchB.matches[0];

  // Fetch both schools' data in parallel.
  const [dataA, dataB] = await Promise.all([
    fetchOrganizationData(schoolARecord.id),
    fetchOrganizationData(schoolBRecord.id),
  ]);

  return jsonResponse({
    success: true,
    intent: "compare",
    message: "Both schools were successfully resolved and their data was retrieved.",
    comparison: {
      schoolA: {
        id: schoolARecord.id,
        name: schoolARecord.org_name,
        district: schoolARecord.district,
        county: schoolARecord.county,
        data: dataA,
      },
      schoolB: {
        id: schoolBRecord.id,
        name: schoolBRecord.org_name,
        district: schoolBRecord.district,
        county: schoolBRecord.county,
        data: dataB,
      },
    },
    generated_at: new Date().toISOString(),
  }, 200);
}

// ---------------------------------------------
// EXISTING SINGLE-SCHOOL FLOW
// ---------------------------------------------

const schoolName = analysis.entities.schoolName;


      if (!schoolName) {
        return jsonResponse({
          success: false,
          message: "I couldn't identify a school name in your question.",
          analysis: {
            intent: analysis.intent,
            operation: analysis.operation,
          },
        }, 400);
      }

      // Resolve the school against the organization database.
      const searchResult = await searchSchools(schoolName, {
  locationName: analysis.entities.locationName,
  locationType: analysis.entities.locationType,
});

      if (searchResult.matches.length === 0) {
        return jsonResponse({
          success: false,
          message: `No school found matching "${schoolName}".`,
          matches: [],
        }, 404);
      }

     if (
  searchResult.matches.length > 1 ||
  searchResult.has_more
) {
  return clarificationResponse(searchResult);
}

      const school = searchResult.matches[0];

      // Build the execution plan.
      const plan = createQueryPlan(analysis, school.id);

      if (!plan.ready) {
        return jsonResponse({
          success: false,
          message: "I couldn't build a valid query from your question.",
          issues: plan.issues,
        }, 400);
      }

      // Execute the plan against Supabase.
      const result = await executeQueryPlan(plan);

      return jsonResponse({
        ...result,
        school: {
          id: school.id,
          name: school.org_name,
        },
        generated_at: new Date().toISOString(),
      }, 200);
    }

    // ---------------------------------------------
    // FLOW 2: Existing direct school lookup
    // ---------------------------------------------

    let orgId: number;

    if ("org_id" in requestBody) {
      const value = requestBody.org_id;

      if (
        typeof value !== "number" ||
        !Number.isSafeInteger(value) ||
        value <= 0
      ) {
        return jsonResponse({
          success: false,
          message: "org_id must be a positive integer.",
        }, 400);
      }

      orgId = value;
    } else if ("school_name" in requestBody) {
      const schoolName = requestBody.school_name;

      if (
        typeof schoolName !== "string" ||
        !schoolName.trim() ||
        schoolName.trim().length > 150
      ) {
        return jsonResponse({
          success: false,
          message: "school_name must be a non-empty string of at most 150 characters.",
        }, 400);
      }

      const searchResult = await searchSchools(schoolName);

      if (searchResult.matches.length === 0) {
        return jsonResponse({
          success: false,
          message: "No matching school found.",
          matches: [],
        }, 404);
      }

     if (
  searchResult.matches.length > 1 ||
  searchResult.has_more
) {
  return clarificationResponse(searchResult);
}

      orgId = searchResult.matches[0].id;
    } else {
      return jsonResponse({
        success: false,
        message: "Provide a prompt, org_id, or school_name.",
      }, 400);
    }

    const organizationData = await fetchOrganizationData(orgId);

    return jsonResponse({
      success: true,
      message: "Organization data fetched successfully.",
      generated_at: new Date().toISOString(),
      data: organizationData,
    }, 200);

  } catch (error) {
    console.error("Query engine error:", error);

    if (error instanceof OrganizationNotFoundError) {
      return jsonResponse({
        success: false,
        message: "Organization not found.",
      }, 404);
    }

    return jsonResponse({
      success: false,
      message: "Failed to execute the query.",
      code: "QUERY_EXECUTION_FAILED",
    }, 500);
  }
});
