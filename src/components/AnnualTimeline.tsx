import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bug,
  CalendarRange,
  Check,
  Flower2,
  LayoutList,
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
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [viewMode, setViewMode] = useState<'auto' | 'cards' | 'gantt'>('auto');
  const [isCompactScreen, setIsCompactScreen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const [expandedNoteTreeId, setExpandedNoteTreeId] = useState<string | null>(null);
  const [hoveredNote, setHoveredNote] = useState<{
    name: string;
    note: string;
    top: number;
    left: number;
  } | null>(null);

  useEffect(() => {
    const onResize = () => setIsCompactScreen(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const showCards = viewMode === 'cards' || (viewMode === 'auto' && isCompactScreen);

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

  const badgeAlignClass =
    refPercent < 10
      ? 'translate-x-0'
      : refPercent > 86
      ? '-translate-x-full'
      : '-translate-x-1/2';

  // Auto-scroll horizontal Gantt so today's red line is centered on smaller screens
  useEffect(() => {
    if (showCards) return;
    const container = scrollContainerRef.current;
    if (!container) return;
    if (container.scrollWidth <= container.clientWidth) return;

    const labelPx = window.innerWidth < 640 ? 152 : 280;
    const trackWidth = container.scrollWidth - labelPx;
    const targetX = labelPx + (trackWidth * refPercent) / 100;
    const visibleTrackCenter = labelPx + (container.clientWidth - labelPx) / 2;
    container.scrollTo({
      left: Math.max(0, targetX - visibleTrackCenter),
      behavior: 'smooth',
    });
  }, [showCards, refPercent, trees.length]);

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
    <div className="space-y-3">
      {/* View Switcher Bar (Mobile-friendly full-width cards vs 12-month horizontal table) */}
      <div className="flex flex-wrap items-center justify-between gap-2 no-print">
        <div className="inline-flex items-center gap-1 p-1 bg-[var(--surface-subtle)] border border-[var(--border-subtle)] rounded-lg">
          <button
            type="button"
            onClick={() => setViewMode('cards')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              showCards
                ? 'bg-[var(--surface-bg)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <LayoutList className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Fiches 12 mois</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('gantt')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              !showCards
                ? 'bg-[var(--surface-bg)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <CalendarRange className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Tableau complet</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onAddTree}
          className="md:hidden inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[var(--accent-text)] bg-[var(--accent-soft)] rounded-md whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Nouvel arbre / poste</span>
        </button>
      </div>

      {/* MOBILE / CARDS VIEW: Full-width 12-month visual bar per tree */}
      {showCards ? (
        <div className="bg-[var(--surface-bg)] border border-[var(--border-subtle)] rounded-lg overflow-hidden divide-y divide-[var(--border-subtle)]">
          {/* Compact Top Month Legend for Cards */}
          <div className="px-4 py-2.5 bg-[var(--surface-subtle)] flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[var(--text-secondary)]">
              Arbres & postes ({trees.length})
            </span>
            <span className="font-mono font-semibold tabular-nums text-red-600 dark:text-red-400">
              {isSimulatedDate
                ? `Simulé : ${formatMonthDay(referenceDate)}`
                : `Aujourd’hui : ${formatMonthDay(referenceDate)}`}
            </span>
          </div>

          {trees.map((tree, idx) => {
            const rowBgClass = idx % 2 === 1 ? 'bg-[var(--row-odd)]' : 'bg-[var(--row-even)]';
            const isNoteExpanded = expandedNoteTreeId === tree.id;

            return (
              <div key={tree.id} className={`p-4 space-y-3 ${rowBgClass}`}>
                {/* Card Header */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() => onEditTree(tree)}
                        className="text-base font-semibold text-[var(--text-primary)] hover:text-[var(--accent-text)] text-left"
                      >
                        {tree.name}
                      </button>
                      <span className="text-xs text-[var(--text-muted)]">
                        {tree.category} · {tree.tasks.length}{' '}
                        {tree.tasks.length > 1 ? 'périodes' : 'période'}
                      </span>
                    </div>

                    {tree.generalNote && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedNoteTreeId((cur) => (cur === tree.id ? null : tree.id))
                        }
                        style={{ color: 'var(--note-text)' }}
                        className={`mt-1 text-left text-xs font-medium w-full ${
                          isNoteExpanded ? 'whitespace-normal leading-relaxed' : 'truncate block'
                        }`}
                      >
                        {tree.generalNote}
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onEditTree(tree)}
                      className="p-2 text-[var(--text-muted)] hover:text-[var(--text-primary)] rounded-md"
                      aria-label={`Modifier ${tree.name}`}
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onQuickAddTask(tree)}
                      className="p-2 text-[var(--accent-text)] bg-[var(--accent-soft)] rounded-md"
                      aria-label={`Ajouter une intervention pour ${tree.name}`}
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Full-width 12-month mini visual bar */}
                <div className="space-y-1">
                  <div className="relative h-7 rounded border border-[var(--border-subtle)] bg-[var(--surface-bg)] overflow-hidden">
                    {/* Month grid */}
                    <div className="absolute inset-0 flex">
                      {monthBlocks.map((m) => (
                        <div
                          key={m.index}
                          style={{
                            width: `${m.widthPct}%`,
                            backgroundColor:
                              m.index === referenceDate.month ? 'var(--month-active-bg)' : undefined,
                          }}
                          className="border-r border-[var(--border-grid)]/60 last:border-r-0"
                        />
                      ))}
                    </div>

                    {/* Task colored segments */}
                    {tree.tasks.map((task) => {
                      const meta = TASK_TYPE_META[task.type];
                      const isDone = task.doneInYear === cycleYear;
                      return getRangeSegments(task.start, task.end).map((seg, sIdx) => (
                        <button
                          key={`${task.id}-${sIdx}`}
                          type="button"
                          onClick={() => onSelectTask(tree, task)}
                          style={{
                            left: `${seg.startPct}%`,
                            width: `max(${seg.widthPct}%, 10px)`,
                          }}
                          aria-label={`${task.label} (${formatRangeLabel(task.start, task.end)})`}
                          className={`absolute top-1 bottom-1 rounded-xs border ${
                            isDone
                              ? 'bg-slate-300 dark:bg-slate-700 border-slate-400 opacity-75'
                              : `${meta.barBg} ${meta.barBorder}`
                          }`}
                        />
                      ));
                    })}

                    {/* Red Today marker */}
                    <div
                      style={{ left: `${refPercent}%` }}
                      className="absolute top-0 bottom-0 w-[2px] bg-red-600 z-20 pointer-events-none"
                      aria-hidden="true"
                    />
                  </div>

                  {/* Month initials J F M A M J J A S O N D */}
                  <div className="flex text-[10px] font-medium text-[var(--text-muted)] tabular-nums">
                    {monthBlocks.map((m) => (
                      <div
                        key={m.index}
                        style={{
                          width: `${m.widthPct}%`,
                          color:
                            m.index === referenceDate.month ? 'var(--month-active-text)' : undefined,
                        }}
                        className={`text-center ${
                          m.index === referenceDate.month ? 'font-bold' : ''
                        }`}
                      >
                        {m.name.slice(0, 1)}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Clickable Interventions List */}
                {tree.tasks.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {tree.tasks.map((task) => {
                      const meta = TASK_TYPE_META[task.type];
                      const isDone = task.doneInYear === cycleYear;
                      const isActiveNow = isDateInRange(referenceDate, task.start, task.end);
                      return (
                        <button
                          key={task.id}
                          type="button"
                          onClick={() => onSelectTask(tree, task)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-medium transition-colors ${
                            isDone
                              ? 'bg-slate-200 dark:bg-slate-800 border-slate-300 dark:border-slate-600 text-slate-500 line-through'
                              : `${meta.barBg} ${meta.barBorder} ${meta.barText}`
                          } ${isActiveNow && !isDone ? 'ring-1 ring-red-500/80' : ''}`}
                        >
                          {isDone ? (
                            <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                          ) : (
                            <TaskTypeIcon type={task.type} />
                          )}
                          <span>{task.label}</span>
                          <span className="opacity-75 font-mono tabular-nums">
                            · {formatRangeLabel(task.start, task.end)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        /* DESKTOP / FULL GANTT TABLE VIEW */
        <div className="bg-[var(--surface-bg)] border border-[var(--border-subtle)] rounded-lg overflow-hidden">
          <div className="overflow-x-auto" ref={scrollContainerRef}>
            <div className="min-w-[1000px] relative timeline-grid">
              {/* Dedicated Top Indicator Rail for "Aujourd'hui" badge */}
              <div className="flex border-b border-[var(--border-subtle)] bg-[var(--surface-subtle)]">
                <div className="w-[var(--timeline-label-w)] shrink-0 sticky left-0 z-20 bg-[var(--surface-subtle)] border-r border-[var(--border-subtle)] px-3 sm:px-4 py-1 flex items-center justify-between">
                  <span className="text-[11px] font-medium text-[var(--text-muted)] truncate">
                    Repère
                  </span>
                  <span className="hidden sm:inline text-[11px] text-[var(--text-muted)] tabular-nums">
                    365 jours
                  </span>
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
                <div className="w-[var(--timeline-label-w)] shrink-0 sticky left-0 z-20 bg-[var(--surface-subtle)] border-r border-[var(--border-subtle)] px-3 sm:px-4 py-2 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--text-secondary)] tracking-wide truncate">
                    Arbre ({trees.length})
                  </span>
                  <button
                    type="button"
                    onClick={onAddTree}
                    className="p-1.5 rounded bg-[var(--accent-soft)] text-[var(--accent-text)] hover:opacity-85 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 no-print shrink-0"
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
                            color: isCurrentMonth
                              ? 'var(--month-active-text)'
                              : 'var(--text-secondary)',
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

              {/* Tree Rows */}
              <div className="relative divide-y divide-[var(--border-subtle)]">
                {trees.map((tree, idx) => {
                  const { items, laneCount } = layoutTasksInLanes(tree.tasks);
                  const baseHeight = tree.generalNote ? 56 : 52;
                  const rowHeight = Math.max(baseHeight, laneCount * 36 + 16);
                  const rowBgClass =
                    idx % 2 === 1 ? 'bg-[var(--row-odd)]' : 'bg-[var(--row-even)]';

                  return (
                    <div
                      key={tree.id}
                      className={`flex group transition-colors ${rowBgClass} hover:bg-[var(--row-hover)]`}
                    >
                      {/* Sticky Left Column */}
                      <div
                        className={`w-[var(--timeline-label-w)] shrink-0 sticky left-0 z-20 border-r border-[var(--border-subtle)] px-3 sm:px-4 py-2 flex items-center justify-between gap-1.5 transition-colors ${rowBgClass} group-hover:bg-[var(--row-hover)]`}
                      >
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => onEditTree(tree)}
                            className="text-left text-xs sm:text-sm font-semibold text-[var(--text-primary)] hover:text-[var(--accent-text)] truncate block w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded"
                            title={tree.generalNote ? `${tree.name} — ${tree.generalNote}` : tree.name}
                          >
                            {tree.name}
                          </button>
                          <div className="text-[11px] sm:text-xs text-[var(--text-muted)] flex items-center gap-1.5 truncate">
                            <span className="truncate hidden sm:inline">{tree.category}</span>
                            <span className="hidden sm:inline" aria-hidden="true">·</span>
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

                        <div className="flex items-center gap-0.5 opacity-80 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0 no-print">
                          <button
                            type="button"
                            onClick={() => onEditTree(tree)}
                            className="hidden sm:inline-flex p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/10 rounded transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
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
                        {monthBlocks.map((m) => (
                          <div
                            key={m.index}
                            style={{
                              left: `${m.startPct}%`,
                              width: `${m.widthPct}%`,
                              backgroundColor:
                                m.index === referenceDate.month
                                  ? 'var(--month-active-bg)'
                                  : undefined,
                            }}
                            className="absolute top-0 bottom-0 border-r border-[var(--border-grid)]/70 last:border-r-0 pointer-events-none"
                          />
                        ))}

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
                              title={`${tree.name} — ${task.label} (${formatRangeLabel(
                                task.start,
                                task.end
                              )})${task.weatherTip ? ` · ${task.weatherTip}` : ''}`}
                              className={`absolute z-10 flex items-center gap-1.5 px-2 rounded border text-xs font-medium transition-all cursor-pointer overflow-hidden whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 ${
                                isDone
                                  ? 'bg-slate-200 dark:bg-slate-800 border-slate-300 dark:border-slate-600 text-slate-500 dark:text-slate-400 opacity-80'
                                  : `${meta.barBg} ${meta.barBorder} ${meta.barText} ${meta.barHover}`
                              } ${isActiveNow && !isDone ? 'ring-1 ring-red-500/70 shadow-xs' : ''} ${
                                isSelected ? 'ring-2 ring-slate-900 dark:ring-white' : ''
                              }`}
                            >
                              {isDone ? (
                                <Check
                                  className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0"
                                  aria-hidden="true"
                                />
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
                  style={{
                    left: `calc(var(--timeline-label-w) + (100% - var(--timeline-label-w)) * ${
                      refPercent / 100
                    })`,
                  }}
                  className="absolute top-0 bottom-0 w-[2px] bg-red-600 z-30 pointer-events-none"
                  aria-hidden="true"
                />
              </div>

              {/* Bottom Axis */}
              <div className="border-t border-[var(--border-subtle)] bg-[var(--surface-subtle)]">
                <div className="flex border-b border-[var(--border-subtle)]">
                  <div className="w-[var(--timeline-label-w)] shrink-0 sticky left-0 z-20 bg-[var(--surface-subtle)] border-r border-[var(--border-subtle)] px-3 sm:px-4 py-1.5 text-xs font-medium text-[var(--text-secondary)]">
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
                            color: isCurrentMonth
                              ? 'var(--month-active-text)'
                              : 'var(--text-secondary)',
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

                <div className="flex border-b border-[var(--border-subtle)]">
                  <div className="w-[var(--timeline-label-w)] shrink-0 sticky left-0 z-20 bg-[var(--surface-subtle)] border-r border-[var(--border-subtle)] px-3 sm:px-4 py-1.5 text-xs font-medium text-[var(--text-secondary)]">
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

                <div className="flex">
                  <div className="w-[var(--timeline-label-w)] shrink-0 sticky left-0 z-20 bg-[var(--surface-subtle)] border-r border-[var(--border-subtle)] px-3 sm:px-4 py-1 text-[11px] text-[var(--text-muted)]">
                    Repères (5 jours)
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
        </div>
      )}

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
