import React from 'react';
import { CalendarClock, CheckCircle2, Circle, ExternalLink } from 'lucide-react';
import type { MonthDay, TaskPeriod, TreeRow } from '../types/planner';
import {
  daysRemainingInRange,
  daysUntilStart,
  formatMonthDay,
  formatRangeLabel,
  getSeasonForDate,
  isDateInRange,
} from '../utils/yearlessDate';
import { TASK_TYPE_META } from '../utils/taskStyles';

interface CurrentFocusPanelProps {
  trees: TreeRow[];
  referenceDate: MonthDay;
  cycleYear: number;
  onToggleDone: (treeId: string, taskId: string) => void;
  onSelectTask: (tree: TreeRow, task: TaskPeriod) => void;
}

interface FlatTaskItem {
  tree: TreeRow;
  task: TaskPeriod;
  daysLeft?: number;
  daysUntil?: number;
}

export const CurrentFocusPanel: React.FC<CurrentFocusPanelProps> = ({
  trees,
  referenceDate,
  cycleYear,
  onToggleDone,
  onSelectTask,
}) => {
  const season = getSeasonForDate(referenceDate);

  const activeNow: FlatTaskItem[] = [];
  const upcomingSoon: FlatTaskItem[] = [];

  for (const tree of trees) {
    for (const task of tree.tasks) {
      if (isDateInRange(referenceDate, task.start, task.end)) {
        activeNow.push({
          tree,
          task,
          daysLeft: daysRemainingInRange(referenceDate, task.end),
        });
      } else {
        const until = daysUntilStart(referenceDate, task.start);
        if (until > 0 && until <= 45) {
          upcomingSoon.push({
            tree,
            task,
            daysUntil: until,
          });
        }
      }
    }
  }

  activeNow.sort((a, b) => (a.daysLeft ?? 0) - (b.daysLeft ?? 0));
  upcomingSoon.sort((a, b) => (a.daysUntil ?? 0) - (b.daysUntil ?? 0));

  return (
    <section
      aria-label="Synthèse de la période"
      className="bg-[var(--surface-bg)] border border-[var(--border-subtle)] rounded-lg"
    >
      <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 text-sm">
          <CalendarClock className="w-4 h-4 text-[var(--accent-text)] shrink-0" aria-hidden="true" />
          <span className="font-semibold text-[var(--text-primary)]">
            Position actuelle : {formatMonthDay(referenceDate, true)}
          </span>
          <span className="text-[var(--border-subtle)]" aria-hidden="true">·</span>
          <span className="text-[var(--text-secondary)]">Saison : {season.name}</span>
        </div>
        <div className="text-xs text-[var(--text-muted)] tabular-nums">
          {activeNow.length} {activeNow.length > 1 ? 'interventions en cours' : 'intervention en cours'}
          <span className="mx-2 text-[var(--border-subtle)]" aria-hidden="true">·</span>
          {upcomingSoon.length} à venir sous 45 jours
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-[var(--border-subtle)]">
        {/* Column 1: En cours maintenant */}
        <div className="p-5">
          <h2 className="text-sm font-semibold text-[var(--text-primary)] mb-3">
            À surveiller ou faire maintenant
          </h2>

          {activeNow.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)] py-2">
              Aucune taille ou traitement prévu pour le {formatMonthDay(referenceDate, true)}. Profitez de cette période calme ou explorez les semaines à venir.
            </p>
          ) : (
            <ul className="divide-y divide-[var(--border-subtle)]/60">
              {activeNow.map(({ tree, task, daysLeft }) => {
                const isDone = task.doneInYear === cycleYear;
                const meta = TASK_TYPE_META[task.type];
                return (
                  <li key={task.id} className="py-2.5 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => onToggleDone(tree.id, task.id)}
                        className="mt-0.5 text-[var(--text-muted)] hover:text-[var(--accent-text)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded"
                        title={isDone ? 'Marquer comme non fait' : 'Marquer comme fait pour cette saison'}
                        aria-label={`${isDone ? 'Annuler' : 'Valider'} ${tree.name} - ${task.label}`}
                      >
                        {isDone ? (
                          <CheckCircle2 className="w-4 h-4 text-[var(--accent-text)]" />
                        ) : (
                          <Circle className="w-4 h-4" />
                        )}
                      </button>

                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => onSelectTask(tree, task)}
                          className={`text-left text-sm font-medium hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded ${
                            isDone ? 'line-through text-[var(--text-muted)]' : 'text-[var(--text-primary)]'
                          }`}
                        >
                          {tree.name} — {task.label}
                        </button>
                        <div className="text-xs text-[var(--text-muted)] flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                          <span className="font-medium text-[var(--text-secondary)]">{meta.label}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{formatRangeLabel(task.start, task.end)}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums text-red-600 dark:text-red-400 font-medium">
                            {daysLeft === 0 ? 'Dernier jour' : `Reste ${daysLeft} j`}
                          </span>
                          {task.weatherTip && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{task.weatherTip}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {task.sourceUrl && (
                      <a
                        href={task.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-[var(--accent-text)] hover:underline inline-flex items-center gap-1 shrink-0 whitespace-nowrap"
                        title="Ouvrir la source trouvée sur internet"
                      >
                        <span>Source</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Column 2: À venir sous 45 jours */}
        <div className="p-5">
          <h2 className="text-sm font-semibold text-[var(--text-primary)] mb-3">
            À venir dans les 45 prochains jours
          </h2>

          {upcomingSoon.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)] py-2">
              Aucune nouvelle fenêtre d’entretien ne démarre dans les 45 prochains jours.
            </p>
          ) : (
            <ul className="divide-y divide-[var(--border-subtle)]/60">
              {upcomingSoon.slice(0, 6).map(({ tree, task, daysUntil }) => {
                const meta = TASK_TYPE_META[task.type];
                return (
                  <li key={task.id} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onSelectTask(tree, task)}
                        className="text-left text-sm font-medium text-[var(--text-primary)] hover:underline truncate block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded"
                      >
                        {tree.name} — {task.label}
                      </button>
                      <div className="text-xs text-[var(--text-muted)] flex items-center gap-2 mt-0.5">
                        <span>{meta.label}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{formatRangeLabel(task.start, task.end)}</span>
                      </div>
                    </div>
                    <span className="text-xs font-mono font-medium tabular-nums text-[var(--text-secondary)] shrink-0 whitespace-nowrap">
                      Dans {daysUntil} j
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
};
