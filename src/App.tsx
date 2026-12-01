import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Palette,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  RotateCcw,
  Search,
  Upload,
} from 'lucide-react';
import type {
  CatalogTreeTemplate,
  MonthDay,
  TaskPeriod,
  TaskType,
  TreeCategory,
  TreeRow,
} from './types/planner';
import { INITIAL_TREES } from './data/initialData';
import {
  TOTAL_DAYS,
  dayOfYear,
  formatMonthDay,
  getTodayMonthDay,
  isDateInRange,
  monthDayFromDayOfYear,
} from './utils/yearlessDate';
import { TASK_TYPE_META } from './utils/taskStyles';
import { AnnualTimeline } from './components/AnnualTimeline';
import { YearOverviewBar } from './components/YearOverviewBar';
import { CurrentFocusPanel } from './components/CurrentFocusPanel';
import { TaskDetailModal } from './components/TaskDetailModal';
import { TreeManagerModal } from './components/TreeManagerModal';
import { CatalogView, ImprovementsView } from './components/CatalogAndIdeasView';
import { ShareAndDeployView } from './components/ShareAndDeployView';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { useAppUpdate } from './hooks/useAppUpdate';

const STORAGE_KEY = 'mon_jardin_trees_v1';
const LEGACY_STORAGE_KEY = 'mon_verger_trees_v1';
const THEME_STORAGE_KEY = 'mon_jardin_theme_v1';
const LEGACY_THEME_KEY = 'mon_verger_theme_v1';

type ActiveTab = 'planning' | 'priorites' | 'catalogue' | 'partager' | 'ameliorations';
type CategoryFilter = 'Tous' | TreeCategory;
type ThemeId = 'clair' | 'fonce' | 'bleu' | 'vert';

const THEMES: { id: ThemeId; label: string; swatchClass: string }[] = [
  { id: 'clair', label: 'Clair', swatchClass: 'bg-slate-100 border-slate-400' },
  { id: 'fonce', label: 'Foncé', swatchClass: 'bg-slate-900 border-slate-500' },
  { id: 'bleu', label: 'Bleu', swatchClass: 'bg-blue-500 border-blue-700' },
  { id: 'vert', label: 'Vert', swatchClass: 'bg-emerald-600 border-emerald-800' },
];

const NAV_TABS: { id: ActiveTab; label: string }[] = [
  { id: 'planning', label: 'Planning' },
  { id: 'priorites', label: 'Priorités' },
  { id: 'catalogue', label: 'Catalogue' },
  { id: 'partager', label: 'Partager' },
  { id: 'ameliorations', label: 'Améliorations' },
];

function loadStoredTrees(): TreeRow[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return INITIAL_TREES;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.map((tree: TreeRow) => {
        if (tree.id !== 'cerisier') return tree;
        const hasLegacyGoudron = tree.tasks?.some((t) => t.id === 'cerisier-goudron');
        if (!hasLegacyGoudron) return tree;
        return {
          ...tree,
          generalNote:
            'Pas de goudron de Norvège sur les plaies (favorise champignons et gommose). Éviter les grosses coupes hivernales.',
          tasks: tree.tasks.filter((t) => t.id !== 'cerisier-goudron'),
        };
      });
    }
    return INITIAL_TREES;
  } catch {
    return INITIAL_TREES;
  }
}

function loadStoredTheme(): ThemeId {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY) || localStorage.getItem(LEGACY_THEME_KEY);
    if (raw === 'clair' || raw === 'fonce' || raw === 'bleu' || raw === 'vert') {
      return raw;
    }
    return 'clair';
  } catch {
    return 'clair';
  }
}

function decodeTreesFromHash(hash: string): TreeRow[] | null {
  if (!hash.startsWith('#planning=')) return null;
  try {
    const b64url = hash.slice('#planning='.length);
    const b64 = b64url.replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
    const binary = atob(b64 + pad);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export default function App() {
  const [trees, setTrees] = useState<TreeRow[]>(loadStoredTrees);
  const [theme, setTheme] = useState<ThemeId>(loadStoredTheme);
  const [activeTab, setActiveTab] = useState<ActiveTab>('planning');
  const [pendingSharedTrees, setPendingSharedTrees] = useState<TreeRow[] | null>(null);
  const { version, hasUpdateReady, status: updateStatus, checkOrApplyUpdate } = useAppUpdate();

  const todayMonthDay = useMemo(() => getTodayMonthDay(), []);
  const currentCycleYear = useMemo(() => new Date().getFullYear(), []);
  const [simulatedDoy, setSimulatedDoy] = useState<number | null>(null);

  const referenceDate: MonthDay = useMemo(() => {
    if (simulatedDoy === null) return todayMonthDay;
    return monthDayFromDayOfYear(simulatedDoy);
  }, [simulatedDoy, todayMonthDay]);

  const isSimulated = simulatedDoy !== null && dayOfYear(referenceDate) !== dayOfYear(todayMonthDay);

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('Tous');
  const [onlyActiveFilter, setOnlyActiveFilter] = useState(false);

  const [taskModalState, setTaskModalState] = useState<{
    tree: TreeRow;
    task: TaskPeriod | null;
    suggestedStart?: MonthDay;
  } | null>(null);
  const [treeModalState, setTreeModalState] = useState<{
    open: boolean;
    tree: TreeRow | null;
  }>({ open: false, tree: null });

  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const shared = decodeTreesFromHash(window.location.hash);
    if (shared) {
      setPendingSharedTrees(shared);
    }
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    root.classList.toggle('dark', theme === 'fonce');
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(trees));
    } catch {
      // Ignore storage quota errors
    }
  }, [trees]);

  useEffect(() => {
    if (!feedbackMsg) return;
    const timer = setTimeout(() => setFeedbackMsg(null), 3500);
    return () => clearTimeout(timer);
  }, [feedbackMsg]);

  const filteredTrees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return trees.filter((tree) => {
      if (categoryFilter !== 'Tous' && tree.category !== categoryFilter) {
        return false;
      }
      if (onlyActiveFilter) {
        const hasActive = tree.tasks.some((t) => isDateInRange(referenceDate, t.start, t.end));
        if (!hasActive) return false;
      }
      if (!q) return true;
      const inTree =
        tree.name.toLowerCase().includes(q) ||
        (tree.generalNote?.toLowerCase().includes(q) ?? false);
      const inTasks = tree.tasks.some(
        (t) =>
          t.label.toLowerCase().includes(q) ||
          (t.notes?.toLowerCase().includes(q) ?? false)
      );
      return inTree || inTasks;
    });
  }, [trees, searchQuery, categoryFilter, onlyActiveFilter, referenceDate]);

  const handleAcceptSharedTrees = () => {
    if (!pendingSharedTrees) return;
    setTrees(pendingSharedTrees);
    setPendingSharedTrees(null);
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    setFeedbackMsg(`Planning partagé importé (${pendingSharedTrees.length} lignes).`);
    setActiveTab('planning');
  };

  const handleDismissSharedTrees = () => {
    setPendingSharedTrees(null);
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
  };

  const handleToggleTaskDone = (treeId: string, taskId: string) => {
    setTrees((prev) =>
      prev.map((tree) => {
        if (tree.id !== treeId) return tree;
        return {
          ...tree,
          tasks: tree.tasks.map((task) => {
            if (task.id !== taskId) return task;
            const currentlyDone = task.doneInYear === currentCycleYear;
            return { ...task, doneInYear: currentlyDone ? null : currentCycleYear };
          }),
        };
      })
    );
  };

  const handleSaveTask = (treeId: string, savedTask: TaskPeriod, isNew: boolean) => {
    setTrees((prev) =>
      prev.map((tree) => {
        if (tree.id !== treeId) return tree;
        if (isNew) {
          return { ...tree, tasks: [...tree.tasks, savedTask] };
        }
        return {
          ...tree,
          tasks: tree.tasks.map((t) => (t.id === savedTask.id ? savedTask : t)),
        };
      })
    );
    setTaskModalState(null);
    setFeedbackMsg(isNew ? 'Période ajoutée au planning.' : 'Intervention mise à jour.');
  };

  const handleDeleteTask = (treeId: string, taskId: string) => {
    setTrees((prev) =>
      prev.map((tree) => {
        if (tree.id !== treeId) return tree;
        return { ...tree, tasks: tree.tasks.filter((t) => t.id !== taskId) };
      })
    );
    setTaskModalState(null);
    setFeedbackMsg('Intervention supprimée.');
  };

  const handleSaveTree = (data: {
    id?: string;
    name: string;
    category: TreeCategory;
    generalNote?: string;
  }) => {
    if (data.id) {
      setTrees((prev) =>
        prev.map((t) =>
          t.id === data.id
            ? { ...t, name: data.name, category: data.category, generalNote: data.generalNote }
            : t
        )
      );
      setFeedbackMsg(`« ${data.name} » mis à jour.`);
    } else {
      const newTree: TreeRow = {
        id: `tree-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: data.name,
        category: data.category,
        generalNote: data.generalNote,
        tasks: [],
      };
      setTrees((prev) => [...prev, newTree]);
      setFeedbackMsg(`« ${data.name} » ajouté. Cliquez sur + de la ligne pour planifier une taille.`);
      setActiveTab('planning');
    }
    setTreeModalState({ open: false, tree: null });
  };

  const handleDeleteTree = (treeId: string) => {
    setTrees((prev) => prev.filter((t) => t.id !== treeId));
    setTreeModalState({ open: false, tree: null });
    setFeedbackMsg('Ligne supprimée du planning.');
  };

  const handleImportCatalogTemplate = (tpl: CatalogTreeTemplate) => {
    const newTree: TreeRow = {
      id: `tree-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: tpl.name,
      category: tpl.category,
      generalNote: tpl.generalNote,
      tasks: tpl.tasks.map((t, idx) => ({
        ...t,
        id: `task-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
        doneInYear: null,
      })),
    };
    setTrees((prev) => [...prev, newTree]);
    setFeedbackMsg(`« ${tpl.name} » ajouté avec ${tpl.tasks.length} période(s).`);
    setActiveTab('planning');
  };

  const handleResetDoneFlags = () => {
    setTrees((prev) =>
      prev.map((tree) => ({
        ...tree,
        tasks: tree.tasks.map((task) => ({ ...task, doneInYear: null })),
      }))
    );
    setFeedbackMsg('Toutes les coches « Fait » ont été réinitialisées pour la nouvelle saison.');
  };

  const handleExportJson = () => {
    const dataStr = JSON.stringify(trees, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mon-jardin-planning-${formatMonthDay(todayMonthDay).replace(/\s+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setFeedbackMsg('Sauvegarde JSON téléchargée.');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (Array.isArray(parsed)) {
          setTrees(parsed);
          setFeedbackMsg(`Planning importé (${parsed.length} lignes).`);
        } else {
          setFeedbackMsg('Format de fichier invalide.');
        }
      } catch {
        setFeedbackMsg('Impossible de lire ce fichier JSON.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const doneCount = useMemo(
    () =>
      trees.reduce(
        (acc, tree) => acc + tree.tasks.filter((t) => t.doneInYear === currentCycleYear).length,
        0
      ),
    [trees, currentCycleYear]
  );

  const totalTasksCount = useMemo(
    () => trees.reduce((acc, tree) => acc + tree.tasks.length, 0),
    [trees]
  );

  return (
    <div className="min-h-screen flex flex-col bg-[var(--app-bg)] text-[var(--text-primary)] transition-colors">
      {/* Top Navigation Bar — 3-zone contract */}
      <header className="bg-[var(--surface-bg)] border-b border-[var(--border-subtle)] no-print">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('planning')}
            className="font-display text-lg font-bold tracking-tight text-[var(--text-primary)] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded"
          >
            Mon Jardin
          </button>

          {/* Zone 2: 5 Clean Single-Line Nav Links */}
          <nav aria-label="Navigation principale" className="hidden md:flex items-center gap-6 text-sm font-medium">
            {NAV_TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  style={{
                    borderColor: active ? 'var(--accent-bg)' : 'transparent',
                  }}
                  className={`py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none ${
                    active
                      ? 'text-[var(--text-primary)] font-semibold'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setTreeModalState({ open: true, tree: null })}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[var(--accent-bg)] rounded-md hover:bg-[var(--accent-hover)] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Ajouter un arbre</span>
            </button>
          </div>
        </div>

        {/* Mobile Nav Strip */}
        <div className="md:hidden border-t border-[var(--border-subtle)] px-4 flex items-center gap-4 overflow-x-auto">
          {NAV_TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                style={{
                  borderColor: active ? 'var(--accent-bg)' : 'transparent',
                }}
                className={`py-2.5 text-xs font-medium border-b-2 whitespace-nowrap shrink-0 ${
                  active ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Shared Link Import Prompt (when scanned from QR code with data) */}
        {pendingSharedTrees && (
          <div className="bg-[var(--accent-soft)] border border-[var(--border-subtle)] rounded-lg p-4 flex flex-wrap items-center justify-between gap-4 no-print">
            <div>
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                Planning partagé détecté ({pendingSharedTrees.length} postes)
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                Souhaitez-vous charger ce planning partagé sur cet appareil ?
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleAcceptSharedTrees}
                className="px-3.5 py-1.5 text-xs font-medium text-white bg-[var(--accent-bg)] hover:bg-[var(--accent-hover)] rounded-md"
              >
                Charger ce planning
              </button>
              <button
                type="button"
                onClick={handleDismissSharedTrees}
                className="px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] bg-[var(--surface-bg)] border border-[var(--border-subtle)] rounded-md"
              >
                Ignorer
              </button>
            </div>
          </div>
        )}

        {/* Page Heading + Theme Switcher & Date Simulator */}
        <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
              Mon Jardin — Planning annuel
            </h1>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              <span className="font-mono font-semibold">{version}</span> · Cycle perpétuel sans année · {trees.length} postes suivis ·{' '}
              <span className="tabular-nums">
                {doneCount}/{totalTasksCount} interventions cochées cette saison
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 no-print">
            {/* Theme Selector Button Group (Clair, Foncé, Bleu, Vert) */}
            <div
              role="group"
              aria-label="Choisir le thème visuel"
              className="bg-[var(--surface-bg)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-1.5 flex items-center gap-1.5"
            >
              <Palette className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0 mr-0.5" aria-hidden="true" />
              <span className="text-xs font-medium text-[var(--text-secondary)] mr-1 whitespace-nowrap">
                Thème :
              </span>
              {THEMES.map((item) => {
                const active = theme === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTheme(item.id)}
                    aria-pressed={active}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[var(--accent-bg)] text-white'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]'
                    }`}
                  >
                    <span
                      className={`w-2.5 h-2.5 rounded-xs border shrink-0 ${item.swatchClass}`}
                      aria-hidden="true"
                    />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Date Simulator Control */}
            <div className="bg-[var(--surface-bg)] border border-[var(--border-subtle)] rounded-lg px-4 py-2 flex flex-wrap items-center gap-3">
              <label
                htmlFor="date-simulator"
                className="text-xs font-medium text-[var(--text-secondary)] whitespace-nowrap"
              >
                Explorer l’année :
              </label>
              <input
                id="date-simulator"
                type="range"
                min={0}
                max={TOTAL_DAYS - 1}
                value={dayOfYear(referenceDate)}
                onChange={(e) => setSimulatedDoy(Number(e.target.value))}
                className="w-36 sm:w-44 accent-red-600 cursor-pointer"
              />
              <span className="text-xs font-mono font-semibold tabular-nums text-red-600 dark:text-red-400 min-w-[74px]">
                {formatMonthDay(referenceDate)}
              </span>
              {isSimulated && (
                <button
                  type="button"
                  onClick={() => setSimulatedDoy(null)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] bg-[var(--surface-subtle)] hover:opacity-85 rounded transition-colors whitespace-nowrap"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  <span>Aujourd’hui</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Transient Feedback Message */}
        {feedbackMsg && (
          <div
            role="status"
            className="bg-[var(--accent-soft)] border border-[var(--border-subtle)] text-[var(--text-primary)] px-4 py-2.5 rounded-lg text-sm flex items-center justify-between no-print"
          >
            <span>{feedbackMsg}</span>
            <button
              type="button"
              onClick={() => setFeedbackMsg(null)}
              className="text-xs font-medium text-[var(--accent-text)] hover:underline ml-4"
            >
              Fermer
            </button>
          </div>
        )}

        {activeTab === 'planning' && (
          <div className="space-y-6">
            {/* Simple General Overview of the Whole Year (no horizontal scroll) */}
            <YearOverviewBar
              trees={trees}
              referenceDate={referenceDate}
              isSimulatedDate={isSimulated}
              cycleYear={currentCycleYear}
              onSelectTask={(tree, task) => setTaskModalState({ tree, task })}
              onEditTree={(tree) => setTreeModalState({ open: true, tree })}
            />

            {/* Compact Focus Panel */}
            <CurrentFocusPanel
              trees={trees}
              referenceDate={referenceDate}
              cycleYear={currentCycleYear}
              onToggleDone={handleToggleTaskDone}
              onSelectTask={(tree, task) => setTaskModalState({ tree, task })}
            />

            {/* Workspace Toolbar: Search, Filters & Actions */}
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 no-print">
              <div className="flex flex-wrap items-center gap-3">
                {/* Search */}
                <div className="relative">
                  <Search
                    className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Rechercher un arbre, pucerons..."
                    className="pl-9 pr-3 py-1.5 w-64 text-sm bg-[var(--surface-bg)] text-[var(--text-primary)] border border-[var(--border-subtle)] rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>

                {/* Segmented Category Filter */}
                <div className="flex items-center gap-1 p-1 bg-[var(--surface-subtle)] border border-[var(--border-subtle)] rounded-lg overflow-x-auto">
                  {(['Tous', 'Fruitier', 'Ornement', 'Toiture & Extérieur'] as CategoryFilter[]).map(
                    (cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategoryFilter(cat)}
                        className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                          categoryFilter === cat
                            ? 'bg-[var(--surface-bg)] text-[var(--text-primary)] shadow-xs'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {cat}
                      </button>
                    )
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setOnlyActiveFilter((v) => !v)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                    onlyActiveFilter
                      ? 'bg-red-50 dark:bg-red-950/60 border-red-400 text-red-700 dark:text-red-300'
                      : 'bg-[var(--surface-bg)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]'
                  }`}
                >
                  Actifs à cette date uniquement
                </button>
              </div>

              {/* Data, QR Share, Install, Update & Print Utilities */}
              <div className="flex flex-wrap items-center gap-2">
                <PWAInstallButton compact onOpenShareTab={() => setActiveTab('partager')} />

                <button
                  type="button"
                  onClick={checkOrApplyUpdate}
                  disabled={updateStatus === 'checking'}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                    hasUpdateReady
                      ? 'bg-[var(--accent-bg)] border-[var(--accent-bg)] text-white hover:bg-[var(--accent-hover)]'
                      : 'text-[var(--text-secondary)] bg-[var(--surface-bg)] border-[var(--border-subtle)] hover:bg-[var(--surface-subtle)]'
                  }`}
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${updateStatus === 'checking' ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>
                    {hasUpdateReady
                      ? 'Installer mise à jour'
                      : updateStatus === 'checking'
                      ? 'Vérification…'
                      : updateStatus === 'up-to-date'
                      ? `À jour (${version})`
                      : updateStatus === 'offline'
                      ? 'Hors ligne'
                      : `Mettre à jour (${version})`}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('partager')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] bg-[var(--surface-bg)] border border-[var(--border-subtle)] rounded-md hover:bg-[var(--surface-subtle)] whitespace-nowrap"
                >
                  <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>QR Code</span>
                </button>

                {doneCount > 0 && (
                  <button
                    type="button"
                    onClick={handleResetDoneFlags}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] bg-[var(--surface-bg)] border border-[var(--border-subtle)] rounded-md hover:bg-[var(--surface-subtle)] whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Nouvelle saison</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleExportJson}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] bg-[var(--surface-bg)] border border-[var(--border-subtle)] rounded-md hover:bg-[var(--surface-subtle)] whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Sauvegarder</span>
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] bg-[var(--surface-bg)] border border-[var(--border-subtle)] rounded-md hover:bg-[var(--surface-subtle)] whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Importer</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json"
                  onChange={handleImportJson}
                  className="hidden"
                />

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] bg-[var(--surface-bg)] border border-[var(--border-subtle)] rounded-md hover:bg-[var(--surface-subtle)] whitespace-nowrap"
                >
                  <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Imprimer</span>
                </button>
              </div>
            </div>

            {/* Interactive 12-Month Yearless Timeline */}
            <AnnualTimeline
              trees={filteredTrees}
              referenceDate={referenceDate}
              isSimulatedDate={isSimulated}
              cycleYear={currentCycleYear}
              selectedTaskId={taskModalState?.task?.id ?? null}
              onSelectTask={(tree, task) => setTaskModalState({ tree, task })}
              onQuickAddTask={(tree, suggestedStart) =>
                setTaskModalState({ tree, task: null, suggestedStart })
              }
              onAddTree={() => setTreeModalState({ open: true, tree: null })}
              onEditTree={(tree) => setTreeModalState({ open: true, tree })}
            />

            {/* Clean Legend & Usage Tip */}
            <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-[var(--text-secondary)] px-1">
              <div className="flex flex-wrap items-center gap-4">
                {(['taille', 'traitement', 'vigilance', 'entretien'] as TaskType[]).map((t) => {
                  const meta = TASK_TYPE_META[t];
                  return (
                    <span key={t} className="inline-flex items-center gap-1.5">
                      <span className={`w-2.5 h-2.5 rounded-xs ${meta.dotColor}`} aria-hidden="true" />
                      <span>{meta.label}</span>
                    </span>
                  );
                })}
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-red-600 inline-block" aria-hidden="true" />
                  <span>Position dans l’année</span>
                </span>
              </div>
              <p className="text-[var(--text-muted)] no-print">
                Cliquez sur + en haut de colonne pour ajouter un arbre · Cliquez sur + d’une ligne pour ajouter une période
              </p>
            </div>
          </div>
        )}

        {activeTab === 'priorites' && (
          <div className="space-y-6">
            <CurrentFocusPanel
              trees={trees}
              referenceDate={referenceDate}
              cycleYear={currentCycleYear}
              onToggleDone={handleToggleTaskDone}
              onSelectTask={(tree, task) => setTaskModalState({ tree, task })}
            />

            <div className="bg-[var(--surface-bg)] border border-[var(--border-subtle)] rounded-lg divide-y divide-[var(--border-subtle)]">
              <div className="px-5 py-4 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-[var(--text-primary)]">
                    Toutes les fiches & conseils enregistrés
                  </h2>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">
                    Vue détaillée de chaque arbre avec vos notes trouvées sur internet et conditions météo.
                  </p>
                </div>
                {doneCount > 0 && (
                  <button
                    type="button"
                    onClick={handleResetDoneFlags}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] bg-[var(--surface-bg)] border border-[var(--border-subtle)] rounded-md hover:bg-[var(--surface-subtle)]"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Réinitialiser les coches</span>
                  </button>
                )}
              </div>

              {trees.map((tree) => (
                <div key={tree.id} className="p-5 space-y-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <h3 className="text-base font-semibold text-[var(--text-primary)]">{tree.name}</h3>
                      <p className="text-xs text-[var(--text-muted)]">
                        {tree.category}
                        {tree.generalNote ? ` · ${tree.generalNote}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTaskModalState({ tree, task: null })}
                      className="text-xs font-medium text-[var(--accent-text)] hover:underline inline-flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Ajouter une période</span>
                    </button>
                  </div>

                  {tree.tasks.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)] italic">
                      Aucune intervention planifiée pour le moment.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {tree.tasks.map((task) => {
                        const meta = TASK_TYPE_META[task.type];
                        const isDone = task.doneInYear === currentCycleYear;
                        const active = isDateInRange(referenceDate, task.start, task.end);
                        return (
                          <button
                            key={task.id}
                            type="button"
                            onClick={() => setTaskModalState({ tree, task })}
                            className={`text-left p-3.5 rounded-md border transition-colors ${
                              active
                                ? 'border-red-400 bg-red-50/40 dark:bg-red-950/30 hover:bg-red-50/70 dark:hover:bg-red-950/50'
                                : 'border-[var(--border-subtle)] bg-[var(--surface-subtle)]/60 hover:bg-[var(--surface-subtle)]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={`text-sm font-semibold ${
                                  isDone ? 'line-through text-[var(--text-muted)]' : 'text-[var(--text-primary)]'
                                }`}
                              >
                                {task.label}
                              </span>
                              <span className="text-xs font-mono tabular-nums text-[var(--text-secondary)] shrink-0">
                                {formatMonthDay(task.start)} – {formatMonthDay(task.end)}
                              </span>
                            </div>
                            <div className="text-xs text-[var(--text-muted)] mt-1">
                              {meta.label}
                              {task.weatherTip ? ` · ${task.weatherTip}` : ''}
                              {active ? ' · En cours' : ''}
                              {isDone ? ' · Fait' : ''}
                            </div>
                            {task.notes && (
                              <p className="text-xs text-[var(--text-secondary)] mt-2 line-clamp-2 leading-relaxed">
                                {task.notes}
                              </p>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'catalogue' && (
          <CatalogView
            existingTrees={trees}
            onImportTemplate={handleImportCatalogTemplate}
          />
        )}

        {activeTab === 'partager' && (
          <ShareAndDeployView
            trees={trees}
            version={version}
            hasUpdateReady={hasUpdateReady}
            updateStatus={updateStatus}
            onCheckOrApplyUpdate={checkOrApplyUpdate}
          />
        )}

        {activeTab === 'ameliorations' && <ImprovementsView />}
      </main>

      <OfflineIndicator />

      {/* Modals */}
      {taskModalState && (
        <TaskDetailModal
          tree={taskModalState.tree}
          initialTask={taskModalState.task}
          suggestedStart={taskModalState.suggestedStart}
          cycleYear={currentCycleYear}
          onClose={() => setTaskModalState(null)}
          onSave={handleSaveTask}
          onDelete={handleDeleteTask}
        />
      )}

      {treeModalState.open && (
        <TreeManagerModal
          initialTree={treeModalState.tree}
          onClose={() => setTreeModalState({ open: false, tree: null })}
          onSave={handleSaveTree}
          onDelete={handleDeleteTree}
        />
      )}
    </div>
  );
}
