
import { supabase } from "./client.ts";

export interface SchoolMatch {
  id: number;
  org_name: string;
  org_type: string;
  school_code: string | null;
  district: string | null;
  district_code: string | null;
  county: string | null;
  county_code: string | null;
}

export interface SchoolSearchResult {
  matches: SchoolMatch[];
  match_type: "exact" | "partial";
  has_more: boolean;
}

export interface SchoolSearchOptions {
  locationName?: string | null;
  locationType?: "district" | "county" | "place" | null;
}

interface SchoolRecord {
  id: number;
  org_name: string;
  org_type: string;
  parent_id: number | null;
  school_code: string | null;
}

interface DistrictRecord {
  id: number;
  org_name: string;
  parent_id: number | null;
  district_code: string | null;
}

interface CountyRecord {
  id: number;
  org_name: string;
  county_code: string | null;
}

interface LocationRecord {
  id: number;
  org_name: string;
  org_type: string;
}

const MAX_RESULTS = 25;
const MAX_LOCATION_RESULTS = 1000;

/**
 * Validate user-provided search terms.
 * Prevents unsupported LIKE wildcard characters.
 */
function validateSearchTerm(
  value: string,
  label: string,
  maxLength: number,
): void {
  if (!value || value.length > maxLength) {
    throw new Error(
      `${label} must be between 1 and ${maxLength} characters.`,
    );
  }

  if (
    value.includes("%") ||
    value.includes("_") ||
    value.includes("\\")
  ) {
    throw new Error(
      `${label} contains unsupported characters.`,
    );
  }
}

/**
 * Normalize location names before database lookup.
 *
 * Example:
 * "Atlantic County" becomes "Atlantic"
 * because the database stores the county as "Atlantic".
 */

function normalizeLocationName(locationName: string): string {
  const name = locationName.trim();
  const lowerName = name.toLocaleLowerCase("en-US");

  const suffixes = [
    " school district",
    " district",
    " county",
  ];

  for (const suffix of suffixes) {
    if (lowerName.endsWith(suffix)) {
      return name.slice(0, -suffix.length).trim();
    }
  }

  return name;
}


/**
 * Resolve a location name to district IDs.
 *
 * District:
 *   Find the district directly.
 *
 * County:
 *   Find the county, then retrieve its child districts.
 *
 * Place:
 *   Search both district and county names.
 */
async function resolveDistrictIds(
  locationName: string,
  locationType: SchoolSearchOptions["locationType"],
): Promise<number[]> {
  const searchName = normalizeLocationName(locationName);

  if (!searchName) {
    return [];
  }

  const locationTypes =
    locationType === "district"
      ? ["district"]
      : locationType === "county"
        ? ["county"]
        : ["district", "county"];

  // Step 1: Try an exact location match.
  let { data: locations, error } = await supabase
    .from("org")
    .select("id, org_name, org_type")
    .in("org_type", locationTypes)
    .ilike("org_name", searchName)
    .limit(MAX_LOCATION_RESULTS);

  if (error) {
    throw error;
  }

  // Step 2: Try partial matching if no exact match exists.
  if (!locations || locations.length === 0) {
    const result = await supabase
      .from("org")
      .select("id, org_name, org_type")
      .in("org_type", locationTypes)
      .ilike("org_name", `%${searchName}%`)
      .limit(MAX_LOCATION_RESULTS);

    if (result.error) {
      throw result.error;
    }

    locations = result.data;
  }

  const matchedLocations = (locations ?? []) as LocationRecord[];

  if (matchedLocations.length === 0) {
    return [];
  }

  // Step 3: Collect directly matched district IDs.
  const districtIds = matchedLocations
    .filter((location) => location.org_type === "district")
    .map((location) => location.id);

  // Step 4: Collect matched county IDs.
  const countyIds = matchedLocations
    .filter((location) => location.org_type === "county")
    .map((location) => location.id);

  // Step 5: Find all districts belonging to matched counties.
  if (countyIds.length > 0) {
    const { data: districts, error: districtError } = await supabase
      .from("org")
      .select("id")
      .eq("org_type", "district")
      .in("parent_id", countyIds);

    if (districtError) {
      throw districtError;
    }

    for (const district of districts ?? []) {
      districtIds.push(district.id);
    }
  }

  // Step 6: Remove duplicate district IDs.
  return [...new Set(districtIds)];
}

/**
 * Fetch school candidates by exact or partial name.
 * Location filtering is applied before the result limit.
 */
async function fetchSchoolCandidates(
  schoolName: string,
  matchType: "exact" | "partial",
  districtIds?: number[],
): Promise<SchoolRecord[]> {
  const searchPattern = matchType === "exact"
    ? schoolName
    : `%${schoolName}%`;

  let query = supabase
    .from("org")
    .select("id, org_name, org_type, parent_id, school_code")
    .eq("org_type", "school")
    .ilike("org_name", searchPattern);

  if (districtIds !== undefined) {
    if (districtIds.length === 0) {
      return [];
    }

    query = query.in("parent_id", districtIds);
  }

  const { data, error } = await query.limit(MAX_RESULTS + 1);

  if (error) {
    throw error;
  }

  return (data ?? []) as SchoolRecord[];
}

/**
 * Enrich school matches with district and county information.
 */
async function enrichSchoolMatches(
  schools: SchoolRecord[],
): Promise<SchoolMatch[]> {
  if (schools.length === 0) {
    return [];
  }

  // Get unique district IDs.
  const districtIds = [
    ...new Set(
      schools
        .map((school) => school.parent_id)
        .filter((id): id is number => id !== null),
    ),
  ];

  let districts: DistrictRecord[] = [];

  if (districtIds.length > 0) {
    const { data, error } = await supabase
      .from("org")
      .select("id, org_name, parent_id, district_code")
      .in("id", districtIds);

    if (error) {
      throw error;
    }

    districts = (data ?? []) as DistrictRecord[];
  }

  // Get unique county IDs from the districts.
  const countyIds = [
    ...new Set(
      districts
        .map((district) => district.parent_id)
        .filter((id): id is number => id !== null),
    ),
  ];

  let counties: CountyRecord[] = [];

  if (countyIds.length > 0) {
    const { data, error } = await supabase
      .from("org")
      .select("id, org_name, county_code")
      .in("id", countyIds);

    if (error) {
      throw error;
    }

    counties = (data ?? []) as CountyRecord[];
  }

  // Create lookup maps for efficient enrichment.
  const districtMap = new Map(
    districts.map((district) => [district.id, district]),
  );

  const countyMap = new Map(
    counties.map((county) => [county.id, county]),
  );

  return schools.map((school) => {
    const district = school.parent_id !== null
      ? districtMap.get(school.parent_id)
      : undefined;

    const county = district?.parent_id != null
      ? countyMap.get(district.parent_id)
      : undefined;

    return {
      id: school.id,
      org_name: school.org_name,
      org_type: school.org_type,
      school_code: school.school_code,
      district: district?.org_name ?? null,
      district_code: district?.district_code ?? null,
      county: county?.org_name ?? null,
      county_code: county?.county_code ?? null,
    };
  });
}



interface ImplicitLocation {
  schoolName: string;
  locationName: string;
  locationType: "district" | "county" | null;
}

/**
 * Detect a district or county appended to a school name.
 *
 * Examples:
 * "Franklin Elementary Kearny"
 * "Franklin Elementary School Bergen"
 * "Franklin Elementary North Bergen"
 *
 * Uses the org table as the source of truth.
 */
async function detectTrailingLocation(
  input: string,
): Promise<ImplicitLocation | null> {
  const words = input.trim().split(" ").filter(Boolean);

  // At least one word must remain for the school name.
  if (words.length < 2) {
    return null;
  }

  // Start with the longest possible trailing location.
  for (let startIndex = 1; startIndex < words.length; startIndex++) {
    const candidate = words.slice(startIndex).join(" ");

    // First, try an exact location match.
    let { data: locations, error } = await supabase
      .from("org")
      .select("id, org_type")
      .in("org_type", ["district", "county"])
      .ilike("org_name", candidate)
      .limit(10);

    if (error) {
      throw error;
    }

    // Support shortened location names such as
    // "North Bergen" matching "North Bergen SD".
    if (!locations || locations.length === 0) {
      const result = await supabase
        .from("org")
        .select("id, org_type")
        .in("org_type", ["district", "county"])
        .ilike("org_name", `%${candidate}%`)
        .limit(10);

      if (result.error) {
        throw result.error;
      }

      locations = result.data;
    }

    if (locations && locations.length > 0) {
      const locationTypes = new Set(
        locations.map((location) => location.org_type),
      );

      const locationType = locationTypes.size === 1
        ? locations[0].org_type as "district" | "county"
        : null;

      return {
        schoolName: words.slice(0, startIndex).join(" "),
        locationName: candidate,
        locationType,
      };
    }
  }

  return null;
}


/**
 * Search schools by name, optionally filtering by district or county.
 *
 * Exact and partial matches are combined so an exact short name
 * does not hide other relevant school-name matches.
 */

export async function searchSchools(
  schoolName: string,
  options: SchoolSearchOptions = {},
): Promise<SchoolSearchResult> {
  const originalName = schoolName.trim();

  validateSearchTerm(originalName, "School name", 150);

  let effectiveSchoolName = originalName;
  let locationName = options.locationName?.trim() ?? "";
  let locationType = options.locationType;

  // Step 1: If no location was explicitly provided,
  // check whether the complete school name is an exact match.
  if (!locationName) {
    const fullNameMatches = await fetchSchoolCandidates(
      originalName,
      "exact",
    );

    // Only attempt implicit location detection when the
    // complete school name has no exact database match.
    if (fullNameMatches.length === 0) {
      const implicitLocation = await detectTrailingLocation(
        originalName,
      );

      if (implicitLocation) {
        effectiveSchoolName = implicitLocation.schoolName;
        locationName = implicitLocation.locationName;
        locationType = implicitLocation.locationType;
      }
    }
  }

  // Step 2: Resolve the location into district IDs.
  let districtIds: number[] | undefined;

  if (locationName) {
    validateSearchTerm(locationName, "Location name", 150);

    districtIds = await resolveDistrictIds(
      locationName,
      locationType,
    );

    // Never search outside an explicitly or implicitly
    // detected location when that location cannot be resolved.
    if (districtIds.length === 0) {
      return {
        matches: [],
        match_type: "partial",
        has_more: false,
      };
    }
  }

  // Step 3: Fetch exact school-name matches.
  const exactMatches = await fetchSchoolCandidates(
    effectiveSchoolName,
    "exact",
    districtIds,
  );

  // Step 4: Fetch partial school-name matches.
  const partialMatches = await fetchSchoolCandidates(
    effectiveSchoolName,
    "partial",
    districtIds,
  );

  // Step 5: Combine results and remove duplicate school IDs.
  const uniqueSchools = new Map<number, SchoolRecord>();

  for (const school of exactMatches) {
    uniqueSchools.set(school.id, school);
  }

  for (const school of partialMatches) {
    uniqueSchools.set(school.id, school);
  }

  // Step 6: Prioritize exact matches.
  const exactIds = new Set(
    exactMatches.map((school) => school.id),
  );

  const allMatches = [...uniqueSchools.values()].sort((a, b) => {
    const aExact = exactIds.has(a.id);
    const bExact = exactIds.has(b.id);

    if (aExact !== bExact) {
      return aExact ? -1 : 1;
    }

    return a.org_name.localeCompare(b.org_name);
  });

  // Step 7: Detect whether more results may exist.
  const hasMore =
    exactMatches.length > MAX_RESULTS ||
    partialMatches.length > MAX_RESULTS ||
    allMatches.length > MAX_RESULTS;

  const selectedMatches = allMatches.slice(0, MAX_RESULTS);

  // Step 8: Add district and county information.
  const enrichedMatches = await enrichSchoolMatches(
    selectedMatches,
  );

  return {
    matches: enrichedMatches,
    match_type: exactMatches.length > 0 ? "exact" : "partial",
    has_more: hasMore,
  };
}

