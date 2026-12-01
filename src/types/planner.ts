export interface MonthDay {
  month: number; // 1..12
  day: number; // 1..31
}

export type TaskType = 'taille' | 'traitement' | 'vigilance' | 'entretien';

export type TreeCategory = 'Fruitier' | 'Ornement' | 'Toiture & Extérieur';

export interface TaskPeriod {
  id: string;
  label: string; // e.g., "Taille", "Pucerons", "Pas de goudron de Norvège"
  type: TaskType;
  start: MonthDay;
  end: MonthDay;
  weatherTip?: string; // e.g., "Hors gel, temps sec"
  notes?: string; // Notes & advice found online
  sourceUrl?: string; // Link to reference article / video
  doneInYear?: number | null; // Tracks if completed for current annual cycle
}

export interface TreeRow {
  id: string;
  name: string;
  category: TreeCategory;
  generalNote?: string;
  tasks: TaskPeriod[];
}

export interface CatalogTreeTemplate {
  id: string;
  name: string;
  category: TreeCategory;
  summary: string;
  generalNote: string;
  tasks: Omit<TaskPeriod, 'id' | 'doneInYear'>[];
}
