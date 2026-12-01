import type { TaskType } from '../types/planner';

export interface TaskTypeMeta {
  id: TaskType;
  label: string;
  barBg: string;
  barBorder: string;
  barText: string;
  barHover: string;
  dotColor: string;
}

export const TASK_TYPE_META: Record<TaskType, TaskTypeMeta> = {
  taille: {
    id: 'taille',
    label: 'Taille',
    barBg: 'bg-emerald-100 dark:bg-emerald-950/85',
    barBorder: 'border-emerald-400 dark:border-emerald-600/80',
    barText: 'text-emerald-950 dark:text-emerald-100',
    barHover: 'hover:bg-emerald-200 dark:hover:bg-emerald-900',
    dotColor: 'bg-emerald-600 dark:bg-emerald-400',
  },
  traitement: {
    id: 'traitement',
    label: 'Traitement / Parasites',
    barBg: 'bg-amber-100 dark:bg-amber-950/85',
    barBorder: 'border-amber-400 dark:border-amber-600/80',
    barText: 'text-amber-950 dark:text-amber-100',
    barHover: 'hover:bg-amber-200 dark:hover:bg-amber-900',
    dotColor: 'bg-amber-600 dark:bg-amber-400',
  },
  vigilance: {
    id: 'vigilance',
    label: 'Vigilance / À éviter',
    barBg: 'bg-rose-100 dark:bg-rose-950/85',
    barBorder: 'border-rose-400 dark:border-rose-600/80',
    barText: 'text-rose-950 dark:text-rose-100',
    barHover: 'hover:bg-rose-200 dark:hover:bg-rose-900',
    dotColor: 'bg-rose-600 dark:bg-rose-400',
  },
  entretien: {
    id: 'entretien',
    label: 'Entretien général',
    barBg: 'bg-teal-100 dark:bg-teal-950/85',
    barBorder: 'border-teal-400 dark:border-teal-600/80',
    barText: 'text-teal-950 dark:text-teal-100',
    barHover: 'hover:bg-teal-200 dark:hover:bg-teal-900',
    dotColor: 'bg-teal-600 dark:bg-teal-400',
  },
};
