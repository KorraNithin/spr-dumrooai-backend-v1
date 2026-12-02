
import { supabase } from "./client.ts";

export class OrganizationNotFoundError extends Error {
  constructor(orgId: number) {
    super(`Organization ${orgId} was not found.`);
    this.name = "OrganizationNotFoundError";
  }
}

export async function fetchOrganizationData(orgId: number) {
  // 1. Fetch the requested organization.
  const { data: organization, error: organizationError } =
    await supabase
      .from("org")
      .select("*")
      .eq("id", orgId)
      .maybeSingle();

  if (organizationError) {
    throw new Error(
      `Failed to fetch organization: ${organizationError.message}`,
    );
  }

  if (!organization) {
    throw new OrganizationNotFoundError(orgId);
  }

  // 2. Fetch its parent hierarchy.
  // Example: School -> District -> County -> State.
  const parents = [];
  const visitedIds = new Set<number>([organization.id]);

  let currentOrganization = organization;

  for (let depth = 0; depth < 4; depth++) {
    const parentId = currentOrganization.parent_id;

    if (parentId === null || parentId === undefined) {
      break;
    }

    if (visitedIds.has(parentId)) {
      throw new Error("A circular organization hierarchy was detected.");
    }

    const { data: parent, error: parentError } = await supabase
      .from("org")
      .select("*")
      .eq("id", parentId)
      .maybeSingle();

    if (parentError) {
      throw new Error(
        `Failed to fetch parent organization: ${parentError.message}`,
      );
    }

    if (!parent) {
      throw new Error(
        `Parent organization ${parentId} was not found.`,
      );
    }

    parents.push(parent);
    visitedIds.add(parent.id);
    currentOrganization = parent;
  }

  if (
    currentOrganization.parent_id !== null &&
    currentOrganization.parent_id !== undefined
  ) {
    throw new Error("Organization hierarchy exceeds the supported depth.");
  }

  // 3. Resolve organization levels.
  const hierarchyOrganizations = [organization, ...parents];

  const district =
    hierarchyOrganizations.find((item) => item.org_type === "district") ??
    null;

  const county =
    hierarchyOrganizations.find((item) => item.org_type === "county") ??
    null;

  const state =
    hierarchyOrganizations.find((item) => item.org_type === "state") ??
    null;

  // 4. Fetch all historical records from the 8 school-data tables.
  const [
    profileResult,
    enrollmentResult,
    assessmentResult,
    attendanceResult,
    federalRatingResult,
    growthResult,
    graduationResult,
    staffResult,
  ] = await Promise.all([
    supabase
      .from("school_profile")
      .select("*")
      .eq("org_id", orgId)
      .order("year", { ascending: false }),

    supabase
      .from("enrollment")
      .select("*")
      .eq("org_id", orgId)
      .order("year", { ascending: false }),

    supabase
      .from("assessment")
      .select("*")
      .eq("org_id", orgId)
      .order("year", { ascending: false }),

    supabase
      .from("attendance_discipline")
      .select("*")
      .eq("org_id", orgId)
      .order("year", { ascending: false }),

    supabase
      .from("federal_rating")
      .select("*")
      .eq("org_id", orgId)
      .order("year", { ascending: false }),

    supabase
      .from("growth")
      .select("*")
      .eq("org_id", orgId)
      .order("year", { ascending: false }),

    supabase
      .from("hs_graduation_college")
      .select("*")
      .eq("org_id", orgId)
      .order("year", { ascending: false }),

    supabase
      .from("staff")
      .select("*")
      .eq("org_id", orgId)
      .order("year", { ascending: false }),
  ]);

  // 5. Check every database result.
  const results = [
    { name: "school_profile", result: profileResult },
    { name: "enrollment", result: enrollmentResult },
    { name: "assessment", result: assessmentResult },
    { name: "attendance_discipline", result: attendanceResult },
    { name: "federal_rating", result: federalRatingResult },
    { name: "growth", result: growthResult },
    { name: "hs_graduation_college", result: graduationResult },
    { name: "staff", result: staffResult },
  ];

  for (const item of results) {
    if (item.result.error) {
      throw new Error(
        `Failed to fetch ${item.name}: ${item.result.error.message}`,
      );
    }
  }

  // 6. Return data grouped by table.
  return {
    organization,

    hierarchy: {
      district,
      county,
      state,
      parents,
    },

    datasets: {
      school_profile: profileResult.data ?? [],
      enrollment: enrollmentResult.data ?? [],
      assessment: assessmentResult.data ?? [],
      attendance_discipline: attendanceResult.data ?? [],
      federal_rating: federalRatingResult.data ?? [],
      growth: growthResult.data ?? [],
      hs_graduation_college: graduationResult.data ?? [],
      staff: staffResult.data ?? [],
    },
  };
}
