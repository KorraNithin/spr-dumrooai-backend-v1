export interface Metric {
  table_name: string;
  field: string;
  label: string;
  unit: string | null;
  description: string | null;
  source_sheet: string | null;
  source_column: string | null;
}

export interface StudentGroup {
  code: string;
  label: string;
  category: string;
  sort: number;
  aliases: string[];
}

export interface Metadata {
  metrics: Metric[];
  studentGroups: StudentGroup[];
  loadedAt: number;
}