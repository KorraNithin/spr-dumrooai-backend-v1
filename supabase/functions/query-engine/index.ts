
import {
  fetchOrganizationData,
  OrganizationNotFoundError,
} from "./database/query-executor.ts";

import { searchSchools } from "./database/organization-search.ts";
import { loadMetadata } from "./database/metadata-loader.ts";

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

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse(
      {
        success: false,
        message: "Method not allowed. Use POST.",
      },
      405,
    );
  }

  try {
    let body: unknown;

    try {
      body = await req.json();
    } catch {
      return jsonResponse(
        {
          success: false,
          message: "Invalid JSON request body.",
        },
        400,
      );
    }

    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      return jsonResponse(
        {
          success: false,
          message: "Request body must be a JSON object.",
        },
        400,
      );
    }

    const requestBody = body as Record<string, unknown>;

    let orgId: number;

    // Option 1: Search using an existing organization ID.
    if ("org_id" in requestBody) {
      const value = requestBody.org_id;

      if (
        typeof value !== "number" ||
        !Number.isSafeInteger(value) ||
        value <= 0
      ) {
        return jsonResponse(
          {
            success: false,
            message: "org_id must be a positive integer.",
          },
          400,
        );
      }

      orgId = value;
    }

    // Option 2: Search using a school name.
    else if ("school_name" in requestBody) {
      const schoolName = requestBody.school_name;

      if (
        typeof schoolName !== "string" ||
        !schoolName.trim() ||
        schoolName.trim().length > 150
      ) {
        return jsonResponse(
          {
            success: false,
            message: "school_name must be a non-empty string of at most 150 characters.",
          },
          400,
        );
      }

      const searchResult = await searchSchools(schoolName);

      if (searchResult.matches.length === 0) {
        return jsonResponse(
          {
            success: false,
            message: "No matching school found.",
            matches: [],
          },
          404,
        );
      }

      if (searchResult.matches.length > 1) {
        return jsonResponse(
          {
            success: false,
            message: "Multiple schools found. Please select the correct school.",
            match_type: searchResult.match_type,
            matches: searchResult.matches,
          },
          200,
        );
      }

      orgId = searchResult.matches[0].id;
    } else {
      return jsonResponse(
        {
          success: false,
          message: "Provide either org_id or school_name.",
        },
        400,
      );
    }

    // Fetch the complete school data and metadata.
    const [organizationData, metadata] = await Promise.all([
      fetchOrganizationData(orgId),
      loadMetadata(),
    ]);

    return jsonResponse(
      {
        success: true,
        message: "Organization data fetched successfully.",
        generated_at: new Date().toISOString(),

        data: {
          ...organizationData,

          metadata: {
            metrics: metadata.metrics,
            student_groups: metadata.studentGroups,
          },
        },
      },
      200,
    );
  } catch (error) {
    console.error("Query engine error:", error);

    if (error instanceof OrganizationNotFoundError) {
      return jsonResponse(
        {
          success: false,
          message: "Organization not found.",
        },
        404,
      );
    }

    return jsonResponse(
      {
        success: false,
        message: "Failed to fetch organization data.",
        code: "DATA_FETCH_FAILED",
      },
      500,
    );
  }
});
