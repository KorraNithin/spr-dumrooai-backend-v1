export interface Dataset {
  table_name: string;
  label: string;
  aliases: string[];
}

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
  datasets: Dataset[];
  metrics: Metric[];
  studentGroups: StudentGroup[];
  loadedAt: number;
}