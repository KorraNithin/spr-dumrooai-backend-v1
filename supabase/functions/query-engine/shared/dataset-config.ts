import type { Dataset } from "./types.ts";

export const DATASETS: Dataset[] = [
  {
    table_name: "assessment",
    label: "Assessment",
    aliases: ["assessment", "assessments", "test results", "proficiency"],
  },
  {
    table_name: "attendance_discipline",
    label: "Attendance and Discipline",
    aliases: [
      "attendance",
      "discipline",
      "chronic absenteeism",
      "absenteeism",
    ],
  },
  {
    table_name: "enrollment",
    label: "Enrollment",
    aliases: [
      "enrollment",
      "student enrollment",
      "student population",
    ],
  },
  {
    table_name: "federal_rating",
    label: "Federal Rating",
    aliases: ["federal rating", "school rating"],
  },
  {
    table_name: "growth",
    label: "Growth",
    aliases: ["growth", "student growth"],
  },
  {
    table_name: "hs_graduation_college",
    label: "Graduation and College",
    aliases: [
      "graduation",
      "college",
      "postsecondary",
    ],
  },
  {
    table_name: "school_profile",
    label: "School Profile",
    aliases: ["school profile", "school information"],
  },
  {
    table_name: "staff",
    label: "Staff",
    aliases: ["staff", "teachers", "educators"],
  },
];