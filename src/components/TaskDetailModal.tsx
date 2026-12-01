import React, { useState } from 'react';
import { Check, ExternalLink, Trash2, X } from 'lucide-react';
import type { MonthDay, TaskPeriod, TaskType, TreeRow } from '../types/planner';
import { MONTHS_FR, clampMonthDay, formatRangeLabel, getRangeDurationDays } from '../utils/yearlessDate';
import { TASK_TYPE_META } from '../utils/taskStyles';

interface TaskDetailModalProps {
  tree: TreeRow;
  initialTask: TaskPeriod | null;
  suggestedStart?: MonthDay;
  cycleYear: number;
  onClose: () => void;
  onSave: (treeId: string, task: TaskPeriod, isNew: boolean) => void;
  onDelete: (treeId: string, taskId: string) => void;
}

const TASK_TYPES: TaskType[] = ['taille', 'traitement', 'vigilance', 'entretien'];

function MonthDayInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: MonthDay;
  onChange: (next: MonthDay) => void;
}) {
  const maxDays = MONTHS_FR[value.month - 1]?.days ?? 31;

  return (
    <div>
      <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">{label}</label>
      <div className="grid grid-cols-2 gap-2">
        <select
          value={value.day}
          onChange={(e) => onChange(clampMonthDay({ month: value.month, day: Number(e.target.value) }))}
          className="w-full px-3 py-2 text-sm bg-[var(--surface-bg)] text-[var(--text-primary)] border border-[var(--border-subtle)] rounded-md tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600"
        >
          {Array.from({ length: maxDays }, (_, idx) => idx + 1).map((d) => (
            <option key={d} value={d}>
              {d === 1 ? '1er' : d}
            </option>
          ))}
        </select>

        <select
          value={value.month}
          onChange={(e) => onChange(clampMonthDay({ month: Number(e.target.value), day: value.day }))}
          className="w-full px-3 py-2 text-sm bg-[var(--surface-bg)] text-[var(--text-primary)] border border-[var(--border-subtle)] rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-600"
        >
          {MONTHS_FR.map((m) => (
            <option key={m.index} value={m.index}>
              {m.name}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

export const TaskDetailModal: React.FC<TaskDetailModalProps> = ({
  tree,
  initialTask,
  suggestedStart,
  cycleYear,
  onClose,
  onSave,
  onDelete,
}) => {
  const isNew = initialTask === null;
  const defaultStart = initialTask?.start ?? suggestedStart ?? { month: 3, day: 1 };
  const defaultEnd =
    initialTask?.end ??
    clampMonthDay({
      month: defaultStart.month === 12 ? 12 : defaultStart.month,
      day: Math.min(MONTHS_FR[defaultStart.month - 1].days, defaultStart.day + 25),
    });

  const [label, setLabel] = useState(initialTask?.label ?? 'Taille');
  const [type, setType] = useState<TaskType>(initialTask?.type ?? 'taille');
  const [start, setStart] = useState<MonthDay>(defaultStart);
  const [end, setEnd] = useState<MonthDay>(defaultEnd);
  const [weatherTip, setWeatherTip] = useState(initialTask?.weatherTip ?? '');
  const [notes, setNotes] = useState(initialTask?.notes ?? '');
  const [sourceUrl, setSourceUrl] = useState(initialTask?.sourceUrl ?? '');
  const [isDone, setIsDone] = useState(initialTask?.doneInYear === cycleYear);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const durationDays = getRangeDurationDays(start, end);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedLabel = label.trim() || 'Intervention';
    const cleanUrl = sourceUrl.trim();
    const safeUrl =
      cleanUrl && !/^https?:\/\//i.test(cleanUrl) ? `https://${cleanUrl}` : cleanUrl;

    const payload: TaskPeriod = {
      id: initialTask?.id ?? `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label: trimmedLabel,
      type,
      start: clampMonthDay(start),
      end: clampMonthDay(end),
      weatherTip: weatherTip.trim() || undefined,
      notes: notes.trim() || undefined,
      sourceUrl: safeUrl || undefined,
      doneInYear: isDone ? cycleYear : null,
    };
    onSave(tree.id, payload, isNew);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[1px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-modal-title"
      onClick={onClose}
    >
      <div
        className="bg-[var(--surface-bg)] text-[var(--text-primary)] border border-[var(--border-subtle)] rounded-lg w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-4">
          <div>
            <p className="text-xs text-[var(--text-muted)]">{tree.name} · {tree.category}</p>
            <h2 id="task-modal-title" className="text-lg font-semibold text-[var(--text-primary)]">
              {isNew ? 'Nouvelle période d’entretien' : 'Modifier l’intervention'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] rounded-md transition-colors"
            aria-label="Fermer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div className="space-y-4">
            <div>
              <label htmlFor="task-label" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Nom de l’intervention
              </label>
              <input
                id="task-label"
                type="text"
                required
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Ex. : Taille d’hiver, Pucerons, Traitement anti-mousse..."
                className="w-full px-3 py-2 text-sm bg-[var(--surface-bg)] text-[var(--text-primary)] border border-[var(--border-subtle)] rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div>
              <span className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Nature de l’action
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {TASK_TYPES.map((t) => {
                  const meta = TASK_TYPE_META[t];
                  const active = type === t;
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setType(t)}
                      className={`px-3 py-2 text-xs font-medium rounded-md border text-left transition-colors ${
                        active
                          ? `${meta.barBg} ${meta.barBorder} ${meta.barText} ring-1 ring-current/30`
                          : 'bg-[var(--surface-bg)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]'
                      }`}
                    >
                      {meta.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="p-4 bg-[var(--surface-subtle)] border border-[var(--border-subtle)] rounded-md space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[var(--text-secondary)]">Fenêtre annuelle (sans année)</span>
              <span className="font-mono tabular-nums text-[var(--text-muted)]">
                {formatRangeLabel(start, end)} · {durationDays} j
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <MonthDayInput label="Début de période" value={start} onChange={setStart} />
              <MonthDayInput label="Fin de période" value={end} onChange={setEnd} />
            </div>
            <p className="text-[11px] text-[var(--text-muted)]">
              Astuce : une période peut chevaucher la fin d’année (ex. 15 nov. au 15 janv.).
            </p>
          </div>

          <div>
            <label htmlFor="task-weather" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Conditions météo idéales (optionnel)
            </label>
            <input
              id="task-weather"
              type="text"
              value={weatherTip}
              onChange={(e) => setWeatherTip(e.target.value)}
              placeholder="Ex. : Hors gel, temps sec, sans pluie pendant 48 h"
              className="w-full px-3 py-2 text-sm bg-[var(--surface-bg)] text-[var(--text-primary)] border border-[var(--border-subtle)] rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <div>
            <label htmlFor="task-notes" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Conseils & méthode trouvés sur internet
            </label>
            <textarea
              id="task-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Notez ici la technique de coupe, le nombre d’yeux à garder, les précautions..."
              className="w-full px-3 py-2 text-sm bg-[var(--surface-bg)] text-[var(--text-primary)] border border-[var(--border-subtle)] rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <div>
            <label htmlFor="task-url" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Lien vers l’article ou la vidéo source (optionnel)
            </label>
            <div className="flex gap-2">
              <input
                id="task-url"
                type="text"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="https://..."
                className="flex-1 px-3 py-2 text-sm bg-[var(--surface-bg)] text-[var(--text-primary)] border border-[var(--border-subtle)] rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
              {sourceUrl.trim() && (
                <a
                  href={
                    /^https?:\/\//i.test(sourceUrl.trim())
                      ? sourceUrl.trim()
                      : `https://${sourceUrl.trim()}`
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-2 text-xs font-medium text-[var(--accent-text)] bg-[var(--accent-soft)] border border-[var(--border-subtle)] rounded-md hover:opacity-90 inline-flex items-center gap-1.5 shrink-0"
                >
                  <span>Tester</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => setIsDone((v) => !v)}
              className={`inline-flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-md border transition-colors ${
                isDone
                  ? 'bg-[var(--accent-soft)] border-emerald-400 text-[var(--accent-text)]'
                  : 'bg-[var(--surface-bg)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]'
              }`}
            >
              <Check className={`w-3.5 h-3.5 ${isDone ? 'text-[var(--accent-text)]' : 'text-[var(--text-muted)]'}`} />
              <span>{isDone ? 'Marqué comme fait cette saison' : 'Marquer comme fait cette saison'}</span>
            </button>

            {!isNew && initialTask && (
              <div>
                {confirmDelete ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onDelete(tree.id, initialTask.id)}
                      className="px-3 py-2 text-xs font-medium bg-red-600 text-white rounded-md hover:bg-red-700"
                    >
                      Confirmer suppression
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="px-2.5 py-2 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      Annuler
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-md transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Supprimer</span>
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[var(--text-secondary)] bg-[var(--surface-bg)] border border-[var(--border-subtle)] rounded-md hover:bg-[var(--surface-subtle)]"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-[var(--accent-bg)] rounded-md hover:bg-[var(--accent-hover)] transition-colors"
            >
              {isNew ? 'Ajouter au planning' : 'Enregistrer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
