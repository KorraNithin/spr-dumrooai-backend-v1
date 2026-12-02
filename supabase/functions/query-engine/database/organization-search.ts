import { supabase } from "./client.ts";

export interface SchoolMatch {
  id: number;
  org_name: string;
  org_type: string;
}

export interface SchoolSearchResult {
  matches: SchoolMatch[];
  match_type: "exact" | "partial";
}

export async function searchSchools(
  schoolName: string,
): Promise<SchoolSearchResult> {
  const name = schoolName.trim();

  if (!name || name.length > 150) {
    throw new Error("School name must be between 1 and 150 characters.");
  }

  // Prevent user input from being interpreted as SQL LIKE wildcards.
  if (/[%_\\]/.test(name)) {
    throw new Error("School name contains unsupported characters.");
  }

  // First, try a case-insensitive exact name match.
  const { data: exactMatches, error: exactError } = await supabase
    .from("org")
    .select("id, org_name, org_type")
    .eq("org_type", "school")
    .ilike("org_name", name)
    .limit(10);

  if (exactError) {
    throw exactError;
  }

  if (exactMatches && exactMatches.length > 0) {
    return {
      matches: exactMatches,
      match_type: "exact",
    };
  }

  // If no exact match exists, try a partial name match.
  const { data: partialMatches, error: partialError } = await supabase
    .from("org")
    .select("id, org_name, org_type")
    .eq("org_type", "school")
    .ilike("org_name", `%${name}%`)
    .limit(10);

  if (partialError) {
    throw partialError;
  }

  return {
    matches: partialMatches ?? [],
    match_type: "partial",
  };
}