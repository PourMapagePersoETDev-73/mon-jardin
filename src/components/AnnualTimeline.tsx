import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bug,
  Check,
  Flower2,
  Leaf,
  Pencil,
  Plus,
  Scissors,
  Snowflake,
  Sun,
  Wrench,
} from 'lucide-react';
import type { MonthDay, TaskPeriod, TaskType, TreeRow } from '../types/planner';
import {
  MONTHS_FR,
  TOTAL_DAYS,
  dayOfYear,
  dayOfYearToPercent,
  formatMonthDay,
  formatRangeLabel,
  getRangeSegments,
  isDateInRange,
  monthDayFromDayOfYear,
} from '../utils/yearlessDate';
import { TASK_TYPE_META } from '../utils/taskStyles';

interface AnnualTimelineProps {
  trees: TreeRow[];
  referenceDate: MonthDay;
  isSimulatedDate: boolean;
  cycleYear: number;
  selectedTaskId?: string | null;
  onSelectTask: (tree: TreeRow, task: TaskPeriod) => void;
  onQuickAddTask: (tree: TreeRow, suggestedStart?: MonthDay) => void;
  onAddTree: () => void;
  onEditTree: (tree: TreeRow) => void;
}

function TaskTypeIcon({ type }: { type: TaskType }) {
  const cls = 'w-3.5 h-3.5 shrink-0';
  switch (type) {
    case 'taille':
      return <Scissors className={cls} aria-hidden="true" />;
    case 'traitement':
      return <Bug className={cls} aria-hidden="true" />;
    case 'vigilance':
      return <AlertTriangle className={cls} aria-hidden="true" />;
    case 'entretien':
      return <Wrench className={cls} aria-hidden="true" />;
  }
}

interface PositionedTask {
  task: TaskPeriod;
  lane: number;
  segments: { startPct: number; widthPct: number }[];
}

function layoutTasksInLanes(tasks: TaskPeriod[]): { items: PositionedTask[]; laneCount: number } {
  const sorted = [...tasks].sort((a, b) => dayOfYear(a.start) - dayOfYear(b.start));
  const laneIntervals: { start: number; end: number }[][] = [];
  const items: PositionedTask[] = [];

  for (const task of sorted) {
    const s = dayOfYear(task.start);
    const e = dayOfYear(task.end);
    const intervals = s <= e ? [{ start: s, end: e }] : [{ start: s, end: TOTAL_DAYS - 1 }, { start: 0, end: e }];

    let assignedLane = -1;
    for (let laneIdx = 0; laneIdx < laneIntervals.length; laneIdx++) {
      const existing = laneIntervals[laneIdx];
      const overlaps = intervals.some((iv) =>
        existing.some((ex) => !(iv.end < ex.start || iv.start > ex.end))
      );
      if (!overlaps) {
        assignedLane = laneIdx;
        break;
      }
    }

    if (assignedLane === -1) {
      assignedLane = laneIntervals.length;
      laneIntervals.push([]);
    }

    laneIntervals[assignedLane].push(...intervals);
    items.push({
      task,
      lane: assignedLane,
      segments: getRangeSegments(task.start, task.end),
    });
  }

  return { items, laneCount: Math.max(1, laneIntervals.length) };
}

export const AnnualTimeline: React.FC<AnnualTimelineProps> = ({
  trees,
  referenceDate,
  isSimulatedDate,
  cycleYear,
  selectedTaskId,
  onSelectTask,
  onQuickAddTask,
  onAddTree,
  onEditTree,
}) => {
  const gridRef = useRef<HTMLDivElement | null>(null);
  const [hoveredNote, setHoveredNote] = useState<{
    name: string;
    note: string;
    top: number;
    left: number;
  } | null>(null);

  const monthBlocks = useMemo(() => {
    let accDays = 0;
    return MONTHS_FR.map((m) => {
      const startPct = (accDays / TOTAL_DAYS) * 100;
      const widthPct = (m.days / TOTAL_DAYS) * 100;
      accDays += m.days;
      return { ...m, startPct, widthPct };
    });
  }, []);

  const seasonBands = useMemo(() => {
    return [
      {
        id: 'winter-1',
        label: 'Hiver',
        showLabel: true,
        startPct: 0,
        widthPct: (79 / TOTAL_DAYS) * 100,
        bgClass: 'bg-sky-600 text-white',
        icon: <Snowflake className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
      },
      {
        id: 'spring',
        label: 'Printemps',
        showLabel: true,
        startPct: (79 / TOTAL_DAYS) * 100,
        widthPct: (92 / TOTAL_DAYS) * 100,
        bgClass: 'bg-lime-600 text-white',
        icon: <Flower2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
      },
      {
        id: 'summer',
        label: 'Été',
        showLabel: true,
        startPct: (171 / TOTAL_DAYS) * 100,
        widthPct: (94 / TOTAL_DAYS) * 100,
        bgClass: 'bg-amber-500 text-slate-950',
        icon: <Sun className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
      },
      {
        id: 'autumn',
        label: 'Automne',
        showLabel: true,
        startPct: (265 / TOTAL_DAYS) * 100,
        widthPct: (89 / TOTAL_DAYS) * 100,
        bgClass: 'bg-orange-700 text-white',
        icon: <Leaf className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
      },
      {
        id: 'winter-2',
        label: '',
        showLabel: false,
        startPct: (354 / TOTAL_DAYS) * 100,
        widthPct: (11 / TOTAL_DAYS) * 100,
        bgClass: 'bg-sky-600 text-white',
        icon: null,
      },
    ];
  }, []);

  const refDoy = dayOfYear(referenceDate);
  const refPercent = dayOfYearToPercent(refDoy + 0.5);

  // Prevent the red date badge from clipping on January (left) or December (right)
  const badgeAlignClass =
    refPercent < 10
      ? 'translate-x-0'
      : refPercent > 86
      ? '-translate-x-full'
      : '-translate-x-1/2';

  const handleEmptyTrackClick = (e: React.MouseEvent<HTMLDivElement>, tree: TreeRow) => {
    if (e.target !== e.currentTarget) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(0.999, (e.clientX - rect.left) / rect.width));
    const clickedDoy = Math.floor(ratio * TOTAL_DAYS);
    const suggestedStart = monthDayFromDayOfYear(clickedDoy);
    onQuickAddTask(tree, suggestedStart);
  };

  if (trees.length === 0) {
    return (
      <div className="bg-[var(--surface-bg)] border border-[var(--border-subtle)] rounded-lg p-12 text-center">
        <p className="text-base font-medium text-[var(--text-primary)]">
          Aucun arbre ou poste d’entretien affiché
        </p>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          Ajustez vos filtres ou ajoutez un nouvel arbre pour démarrer votre calendrier annuel.
        </p>
        <button
          type="button"
          onClick={onAddTree}
          className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[var(--accent-bg)] hover:bg-[var(--accent-hover)] rounded-md transition-colors"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Ajouter un arbre ou poste</span>
        </button>
      </div>
    );
  }

  return (
    <div className="bg-[var(--surface-bg)] border border-[var(--border-subtle)] rounded-lg overflow-hidden">
      <div className="overflow-x-auto">
        <div className="min-w-[1080px] relative" ref={gridRef}>
          {/* Dedicated Top Indicator Rail for "Aujourd'hui" badge (never overlaps months!) */}
          <div className="flex border-b border-[var(--border-subtle)] bg-[var(--surface-subtle)]">
            <div className="w-[17.5rem] shrink-0 sticky left-0 z-20 bg-[var(--surface-subtle)] border-r border-[var(--border-subtle)] px-4 py-1 flex items-center justify-between">
              <span className="text-[11px] font-medium text-[var(--text-muted)]">
                Repère temporel
              </span>
              <span className="text-[11px] text-[var(--text-muted)] tabular-nums">365 jours</span>
            </div>
            <div className="flex-1 relative h-7">
              <div
                style={{ left: `${refPercent}%` }}
                className={`absolute top-1 z-30 pointer-events-none ${badgeAlignClass}`}
              >
                <span className="px-2 py-0.5 text-[11px] font-mono font-semibold tabular-nums bg-red-600 text-white rounded shadow-xs whitespace-nowrap inline-block">
                  {isSimulatedDate
                    ? `Simulé · ${formatMonthDay(referenceDate)}`
                    : `Aujourd’hui · ${formatMonthDay(referenceDate)}`}
                </span>
              </div>
              <div
                style={{ left: `${refPercent}%` }}
                className="absolute top-0 bottom-0 w-[2px] bg-red-600 z-20 pointer-events-none"
                aria-hidden="true"
              />
            </div>
          </div>

          {/* Month Names Header Row */}
          <div className="flex border-b border-[var(--border-subtle)] bg-[var(--surface-subtle)]">
            <div className="w-[17.5rem] shrink-0 sticky left-0 z-20 bg-[var(--surface-subtle)] border-r border-[var(--border-subtle)] px-4 py-2 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--text-secondary)] tracking-wide">
                Arbre / Poste ({trees.length})
              </span>
              <button
                type="button"
                onClick={onAddTree}
                className="p-1.5 rounded bg-[var(--accent-soft)] text-[var(--accent-text)] hover:opacity-85 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 no-print"
                title="Ajouter un arbre ou un poste"
                aria-label="Ajouter un arbre ou un poste"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 relative h-9">
              <div className="absolute inset-0 flex">
                {monthBlocks.map((m) => {
                  const isCurrentMonth = m.index === referenceDate.month;
                  return (
                    <div
                      key={m.index}
                      style={{
                        width: `${m.widthPct}%`,
                        backgroundColor: isCurrentMonth ? 'var(--month-active-bg)' : undefined,
                        color: isCurrentMonth ? 'var(--month-active-text)' : 'var(--text-secondary)',
                      }}
                      className={`border-r border-[var(--border-grid)] last:border-r-0 flex items-center justify-center text-xs transition-colors ${
                        isCurrentMonth ? 'font-semibold' : 'font-medium'
                      }`}
                    >
                      {m.name}
                    </div>
                  );
                })}
              </div>
              <div
                style={{ left: `${refPercent}%` }}
                className="absolute top-0 bottom-0 w-[2px] bg-red-600 z-20 pointer-events-none"
                aria-hidden="true"
              />
            </div>
          </div>

          {/* Tree Rows — pronounced zebra contrast */}
          <div className="relative divide-y divide-[var(--border-subtle)]">
            {trees.map((tree, idx) => {
              const { items, laneCount } = layoutTasksInLanes(tree.tasks);
              const baseHeight = tree.generalNote ? 56 : 52;
              const rowHeight = Math.max(baseHeight, laneCount * 36 + 16);
              const rowBgClass =
                idx % 2 === 1
                  ? 'bg-[var(--row-odd)]'
                  : 'bg-[var(--row-even)]';

              return (
                <div
                  key={tree.id}
                  className={`flex group transition-colors ${rowBgClass} hover:bg-[var(--row-hover)]`}
                >
                  {/* Sticky Left Column */}
                  <div
                    className={`w-[17.5rem] shrink-0 sticky left-0 z-20 border-r border-[var(--border-subtle)] px-4 py-2 flex items-center justify-between gap-2 transition-colors ${rowBgClass} group-hover:bg-[var(--row-hover)]`}
                  >
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => onEditTree(tree)}
                        className="text-left text-sm font-semibold text-[var(--text-primary)] hover:text-[var(--accent-text)] truncate block w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded"
                        title={tree.generalNote ? `${tree.name} — ${tree.generalNote}` : tree.name}
                      >
                        {tree.name}
                      </button>
                      <div className="text-xs text-[var(--text-muted)] flex items-center gap-1.5 truncate">
                        <span className="truncate">{tree.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums shrink-0">
                          {tree.tasks.length} {tree.tasks.length > 1 ? 'périodes' : 'période'}
                        </span>
                      </div>
                      {tree.generalNote && (
                        <button
                          type="button"
                          onClick={() => {
                            setHoveredNote(null);
                            onEditTree(tree);
                          }}
                          onMouseEnter={(e) => {
                            const rect = e.currentTarget.getBoundingClientRect();
                            setHoveredNote({
                              name: tree.name,
                              note: tree.generalNote!,
                              top: rect.bottom + 6,
                              left: rect.left,
                            });
                          }}
                          onMouseLeave={() => setHoveredNote(null)}
                          onFocus={(e) => {
                            const rect = e.currentTarget.getBoundingClientRect();
                            setHoveredNote({
                              name: tree.name,
                              note: tree.generalNote!,
                              top: rect.bottom + 6,
                              left: rect.left,
                            });
                          }}
                          onBlur={() => setHoveredNote(null)}
                          style={{ color: 'var(--note-text)' }}
                          className="mt-0.5 text-left text-[11px] font-medium truncate block w-full hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded"
                        >
                          {tree.generalNote}
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-0.5 opacity-75 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0 no-print">
                      <button
                        type="button"
                        onClick={() => onEditTree(tree)}
                        className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/10 rounded transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                        title="Modifier cet arbre ou son commentaire"
                        aria-label={`Modifier ${tree.name}`}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onQuickAddTask(tree)}
                        className="p-1.5 text-[var(--accent-text)] hover:bg-[var(--accent-soft)] rounded transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                        title="Ajouter une intervention"
                        aria-label={`Ajouter une intervention pour ${tree.name}`}
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Timeline Track */}
                  <div
                    style={{ height: `${rowHeight}px` }}
                    onClick={(e) => handleEmptyTrackClick(e, tree)}
                    title="Cliquez sur une zone libre pour ajouter une période à cette date"
                    className="flex-1 relative cursor-crosshair"
                  >
                    {/* Vertical Month Lines */}
                    {monthBlocks.map((m) => (
                      <div
                        key={m.index}
                        style={{
                          left: `${m.startPct}%`,
                          width: `${m.widthPct}%`,
                          backgroundColor:
                            m.index === referenceDate.month ? 'var(--month-active-bg)' : undefined,
                        }}
                        className="absolute top-0 bottom-0 border-r border-[var(--border-grid)]/70 last:border-r-0 pointer-events-none"
                      />
                    ))}

                    {/* Task Bars */}
                    {items.map(({ task, lane, segments }) => {
                      const meta = TASK_TYPE_META[task.type];
                      const isActiveNow = isDateInRange(referenceDate, task.start, task.end);
                      const isDone = task.doneInYear === cycleYear;
                      const isSelected = selectedTaskId === task.id;
                      const topPx = 8 + lane * 36;

                      return segments.map((seg, segIdx) => (
                        <button
                          key={`${task.id}-${segIdx}`}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectTask(tree, task);
                          }}
                          style={{
                            left: `${seg.startPct}%`,
                            width: `max(${seg.widthPct}%, 28px)`,
                            top: `${topPx}px`,
                            height: '28px',
                          }}
                          title={`${tree.name} — ${task.label} (${formatRangeLabel(task.start, task.end)})${
                            task.weatherTip ? ` · ${task.weatherTip}` : ''
                          }`}
                          className={`absolute z-10 flex items-center gap-1.5 px-2 rounded border text-xs font-medium transition-all cursor-pointer overflow-hidden whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 ${
                            isDone
                              ? 'bg-slate-200 dark:bg-slate-800 border-slate-300 dark:border-slate-600 text-slate-500 dark:text-slate-400 opacity-80'
                              : `${meta.barBg} ${meta.barBorder} ${meta.barText} ${meta.barHover}`
                          } ${isActiveNow && !isDone ? 'ring-1 ring-red-500/70 shadow-xs' : ''} ${
                            isSelected ? 'ring-2 ring-slate-900 dark:ring-white' : ''
                          }`}
                        >
                          {isDone ? (
                            <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                          ) : (
                            <TaskTypeIcon type={task.type} />
                          )}
                          <span className={`truncate ${isDone ? 'line-through' : ''}`}>
                            {task.label}
                          </span>
                        </button>
                      ));
                    })}
                  </div>
                </div>
              );
            })}

            {/* Full-Height Red "Today / Reference Date" Vertical Marker */}
            <div
              style={{ left: `calc(17.5rem + (100% - 17.5rem) * ${refPercent / 100})` }}
              className="absolute top-0 bottom-0 w-[2px] bg-red-600 z-30 pointer-events-none"
              aria-hidden="true"
            />
          </div>

          {/* Bottom Axis: Months + Seasons + 5-day Graduation Ticks */}
          <div className="border-t border-[var(--border-subtle)] bg-[var(--surface-subtle)]">
            {/* Months Repeat Bar */}
            <div className="flex border-b border-[var(--border-subtle)]">
              <div className="w-[17.5rem] shrink-0 sticky left-0 z-20 bg-[var(--surface-subtle)] border-r border-[var(--border-subtle)] px-4 py-1.5 text-xs font-medium text-[var(--text-secondary)]">
                Mois de l’année
              </div>
              <div className="flex-1 relative h-7 flex">
                {monthBlocks.map((m) => {
                  const isCurrentMonth = m.index === referenceDate.month;
                  return (
                    <div
                      key={m.index}
                      style={{
                        width: `${m.widthPct}%`,
                        backgroundColor: isCurrentMonth ? 'var(--month-active-bg)' : undefined,
                        color: isCurrentMonth ? 'var(--month-active-text)' : 'var(--text-secondary)',
                      }}
                      className={`border-r border-[var(--border-grid)] last:border-r-0 flex items-center justify-center text-xs ${
                        isCurrentMonth ? 'font-semibold' : 'font-medium'
                      }`}
                    >
                      {m.name}
                    </div>
                  );
                })}
                <div
                  style={{ left: `${refPercent}%` }}
                  className="absolute top-0 bottom-0 w-[2px] bg-red-600 z-30 pointer-events-none"
                />
              </div>
            </div>

            {/* Colored Seasons Band */}
            <div className="flex border-b border-[var(--border-subtle)]">
              <div className="w-[17.5rem] shrink-0 sticky left-0 z-20 bg-[var(--surface-subtle)] border-r border-[var(--border-subtle)] px-4 py-1.5 text-xs font-medium text-[var(--text-secondary)]">
                Saisons
              </div>
              <div className="flex-1 relative h-7">
                {seasonBands.map((s) => (
                  <div
                    key={s.id}
                    style={{ left: `${s.startPct}%`, width: `${s.widthPct}%` }}
                    className={`absolute top-0 bottom-0 flex items-center justify-center gap-1.5 text-xs font-semibold ${s.bgClass}`}
                  >
                    {s.icon}
                    {s.showLabel && <span>{s.label}</span>}
                  </div>
                ))}
                <div
                  style={{ left: `${refPercent}%` }}
                  className="absolute top-0 bottom-0 w-[2px] bg-red-600 z-30 pointer-events-none"
                />
              </div>
            </div>

            {/* Fine Graduation Ruler (73 ticks = 5-day intervals across 365 days) */}
            <div className="flex">
              <div className="w-[17.5rem] shrink-0 sticky left-0 z-20 bg-[var(--surface-subtle)] border-r border-[var(--border-subtle)] px-4 py-1 text-[11px] text-[var(--text-muted)]">
                Repères (pas de 5 jours)
              </div>
              <div className="flex-1 relative h-4 bg-[var(--surface-bg)] flex">
                {Array.from({ length: 73 }).map((_, i) => (
                  <div
                    key={i}
                    className={`flex-1 border-r ${
                      i % 6 === 5
                        ? 'border-[var(--text-muted)]/60'
                        : 'border-[var(--border-grid)]/60'
                    } last:border-r-0`}
                  />
                ))}
                <div
                  style={{ left: `${refPercent}%` }}
                  className="absolute top-0 bottom-0 w-[2px] bg-red-600 z-30 pointer-events-none"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {hoveredNote && (
        <div
          role="tooltip"
          style={{
            top: `${Math.min(hoveredNote.top, window.innerHeight - 120)}px`,
            left: `${Math.min(hoveredNote.left, window.innerWidth - 320)}px`,
          }}
          className="fixed z-50 max-w-xs bg-[var(--surface-bg)] text-[var(--text-primary)] border border-[var(--border-subtle)] rounded-md px-3 py-2 shadow-lg pointer-events-none"
        >
          <p className="text-xs font-semibold">{hoveredNote.name}</p>
          <p className="mt-0.5 text-xs leading-relaxed" style={{ color: 'var(--note-text)' }}>
            {hoveredNote.note}
          </p>
        </div>
      )}
    </div>
  );
};
