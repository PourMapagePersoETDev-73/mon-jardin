import React, { useMemo } from 'react';
import { Check, Flower2, Leaf, Snowflake, Sun } from 'lucide-react';
import type { MonthDay, TaskPeriod, TreeRow } from '../types/planner';
import {
  MONTHS_FR,
  TOTAL_DAYS,
  dayOfYear,
  dayOfYearToPercent,
  formatMonthDay,
  formatRangeLabel,
  getRangeSegments,
  getSeasonForDate,
  isDateInRange,
} from '../utils/yearlessDate';
import { TASK_TYPE_META } from '../utils/taskStyles';

interface YearOverviewBarProps {
  trees: TreeRow[];
  referenceDate: MonthDay;
  isSimulatedDate: boolean;
  cycleYear: number;
  onSelectTask: (tree: TreeRow, task: TaskPeriod) => void;
  onEditTree: (tree: TreeRow) => void;
}

export const YearOverviewBar: React.FC<YearOverviewBarProps> = ({
  trees,
  referenceDate,
  isSimulatedDate,
  cycleYear,
  onSelectTask,
  onEditTree,
}) => {
  const monthBlocks = useMemo(() => {
    let accDays = 0;
    return MONTHS_FR.map((m) => {
      const startPct = (accDays / TOTAL_DAYS) * 100;
      const widthPct = (m.days / TOTAL_DAYS) * 100;
      accDays += m.days;
      return { ...m, startPct, widthPct };
    });
  }, []);

  const seasonBands = useMemo(
    () => [
      {
        id: 'w1',
        label: 'Hiver',
        showLabel: true,
        startPct: 0,
        widthPct: (79 / TOTAL_DAYS) * 100,
        bgClass: 'bg-sky-600 text-white',
        icon: <Snowflake className="w-3 h-3 shrink-0" aria-hidden="true" />,
      },
      {
        id: 'sp',
        label: 'Printemps',
        showLabel: true,
        startPct: (79 / TOTAL_DAYS) * 100,
        widthPct: (92 / TOTAL_DAYS) * 100,
        bgClass: 'bg-lime-600 text-white',
        icon: <Flower2 className="w-3 h-3 shrink-0" aria-hidden="true" />,
      },
      {
        id: 'su',
        label: 'Été',
        showLabel: true,
        startPct: (171 / TOTAL_DAYS) * 100,
        widthPct: (94 / TOTAL_DAYS) * 100,
        bgClass: 'bg-amber-500 text-slate-950',
        icon: <Sun className="w-3 h-3 shrink-0" aria-hidden="true" />,
      },
      {
        id: 'au',
        label: 'Automne',
        showLabel: true,
        startPct: (265 / TOTAL_DAYS) * 100,
        widthPct: (89 / TOTAL_DAYS) * 100,
        bgClass: 'bg-orange-700 text-white',
        icon: <Leaf className="w-3 h-3 shrink-0" aria-hidden="true" />,
      },
      {
        id: 'w2',
        label: '',
        showLabel: false,
        startPct: (354 / TOTAL_DAYS) * 100,
        widthPct: (11 / TOTAL_DAYS) * 100,
        bgClass: 'bg-sky-600 text-white',
        icon: null,
      },
    ],
    []
  );

  const refPercent = dayOfYearToPercent(dayOfYear(referenceDate) + 0.5);
  const season = getSeasonForDate(referenceDate);

  if (trees.length === 0) return null;

  return (
    <section
      aria-label="Vue simple générale de l’année"
      className="bg-[var(--surface-bg)] border border-[var(--border-subtle)] rounded-lg overflow-hidden"
    >
      {/* Compact Header */}
      <div className="px-4 py-2.5 bg-[var(--surface-subtle)] border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs sm:text-sm">
          <h2 className="font-semibold text-[var(--text-primary)]">
            Vue générale de l’année
          </h2>
          <span className="text-[var(--border-subtle)]" aria-hidden="true">·</span>
          <span className="text-[var(--text-secondary)]">{season.name}</span>
        </div>
        <span className="text-xs font-mono font-semibold tabular-nums text-red-600 dark:text-red-400">
          {isSimulatedDate
            ? `Simulation : ${formatMonthDay(referenceDate, true)}`
            : `Aujourd’hui : ${formatMonthDay(referenceDate, true)}`}
        </span>
      </div>

      {/* Full-Width No-Scroll 12-Month Grid */}
      <div className="w-full select-none">
        {/* Month Header */}
        <div className="flex border-b border-[var(--border-subtle)] bg-[var(--surface-subtle)]/70">
          <div className="w-24 sm:w-44 shrink-0 border-r border-[var(--border-subtle)] px-2.5 sm:px-3 py-1.5 text-[11px] font-semibold text-[var(--text-secondary)] truncate">
            Poste
          </div>
          <div className="flex-1 relative flex">
            {monthBlocks.map((m) => {
              const isCurrent = m.index === referenceDate.month;
              return (
                <div
                  key={m.index}
                  style={{
                    width: `${m.widthPct}%`,
                    backgroundColor: isCurrent ? 'var(--month-active-bg)' : undefined,
                    color: isCurrent ? 'var(--month-active-text)' : 'var(--text-muted)',
                  }}
                  className={`border-r border-[var(--border-grid)]/70 last:border-r-0 py-1.5 text-center text-[10px] sm:text-xs tabular-nums ${
                    isCurrent ? 'font-bold' : 'font-medium'
                  }`}
                >
                  <span className="sm:hidden">{m.name.slice(0, 1)}</span>
                  <span className="hidden sm:inline lg:hidden">{m.short.replace('.', '')}</span>
                  <span className="hidden lg:inline">{m.name}</span>
                </div>
              );
            })}
            <div
              style={{ left: `${refPercent}%` }}
              className="absolute top-0 bottom-0 w-[2px] bg-red-600 z-20 pointer-events-none"
              aria-hidden="true"
            />
          </div>
        </div>

        {/* Compact Rows */}
        <div className="relative divide-y divide-[var(--border-subtle)]">
          {trees.map((tree, idx) => {
            const rowBg = idx % 2 === 1 ? 'bg-[var(--row-odd)]' : 'bg-[var(--row-even)]';
            return (
              <div key={tree.id} className={`flex items-stretch ${rowBg}`}>
                <button
                  type="button"
                  onClick={() => onEditTree(tree)}
                  title={tree.generalNote ? `${tree.name} — ${tree.generalNote}` : tree.name}
                  className="w-24 sm:w-44 shrink-0 border-r border-[var(--border-subtle)] px-2.5 sm:px-3 py-1.5 text-left text-[11px] sm:text-xs font-semibold text-[var(--text-primary)] hover:text-[var(--accent-text)] truncate transition-colors"
                >
                  {tree.name}
                </button>

                <div className="flex-1 relative h-7">
                  {/* Vertical month divisions */}
                  {monthBlocks.map((m) => (
                    <div
                      key={m.index}
                      style={{
                        left: `${m.startPct}%`,
                        width: `${m.widthPct}%`,
                        backgroundColor:
                          m.index === referenceDate.month ? 'var(--month-active-bg)' : undefined,
                      }}
                      className="absolute top-0 bottom-0 border-r border-[var(--border-grid)]/60 last:border-r-0 pointer-events-none"
                    />
                  ))}

                  {/* Compact Bars */}
                  {tree.tasks.map((task) => {
                    const meta = TASK_TYPE_META[task.type];
                    const isDone = task.doneInYear === cycleYear;
                    const active = isDateInRange(referenceDate, task.start, task.end);
                    return getRangeSegments(task.start, task.end).map((seg, segIdx) => (
                      <button
                        key={`${task.id}-${segIdx}`}
                        type="button"
                        onClick={() => onSelectTask(tree, task)}
                        style={{
                          left: `${seg.startPct}%`,
                          width: `max(${seg.widthPct}%, 6px)`,
                        }}
                        title={`${tree.name} — ${task.label} (${formatRangeLabel(
                          task.start,
                          task.end
                        )})`}
                        aria-label={`${tree.name} : ${task.label}`}
                        className={`absolute top-1.5 bottom-1.5 z-10 rounded-xs border transition-opacity cursor-pointer flex items-center justify-center overflow-hidden ${
                          isDone
                            ? 'bg-slate-300 dark:bg-slate-700 border-slate-400 opacity-70'
                            : `${meta.barBg} ${meta.barBorder} ${meta.barText}`
                        } ${active && !isDone ? 'ring-1 ring-red-600/80' : ''}`}
                      >
                        {isDone ? (
                          <Check className="w-2.5 h-2.5 shrink-0 hidden sm:block" aria-hidden="true" />
                        ) : (
                          <span className="hidden md:inline text-[10px] font-medium px-1 truncate">
                            {task.label}
                          </span>
                        )}
                      </button>
                    ));
                  })}

                  {/* Red Today Marker */}
                  <div
                    style={{ left: `${refPercent}%` }}
                    className="absolute top-0 bottom-0 w-[2px] bg-red-600 z-20 pointer-events-none"
                    aria-hidden="true"
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Seasons Strip */}
        <div className="flex border-t border-[var(--border-subtle)] bg-[var(--surface-subtle)]">
          <div className="w-24 sm:w-44 shrink-0 border-r border-[var(--border-subtle)] px-2.5 sm:px-3 py-1 text-[10px] sm:text-[11px] font-medium text-[var(--text-muted)]">
            Saisons
          </div>
          <div className="flex-1 relative h-5 sm:h-6">
            {seasonBands.map((s) => (
              <div
                key={s.id}
                style={{ left: `${s.startPct}%`, width: `${s.widthPct}%` }}
                className={`absolute top-0 bottom-0 flex items-center justify-center gap-1 text-[9px] sm:text-[11px] font-semibold overflow-hidden ${s.bgClass}`}
              >
                {s.icon}
                {s.showLabel && <span className="hidden sm:inline">{s.label}</span>}
              </div>
            ))}
            <div
              style={{ left: `${refPercent}%` }}
              className="absolute top-0 bottom-0 w-[2px] bg-red-600 z-20 pointer-events-none"
              aria-hidden="true"
            />
          </div>
        </div>
      </div>
    </section>
  );
};
