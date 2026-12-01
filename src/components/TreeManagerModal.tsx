import React, { useState } from 'react';
import { Trash2, X } from 'lucide-react';
import type { TreeCategory, TreeRow } from '../types/planner';

interface TreeManagerModalProps {
  initialTree: TreeRow | null;
  onClose: () => void;
  onSave: (data: { id?: string; name: string; category: TreeCategory; generalNote?: string }) => void;
  onDelete?: (treeId: string) => void;
}

const CATEGORIES: TreeCategory[] = ['Fruitier', 'Ornement', 'Toiture & Extérieur'];

export const TreeManagerModal: React.FC<TreeManagerModalProps> = ({
  initialTree,
  onClose,
  onSave,
  onDelete,
}) => {
  const isNew = initialTree === null;
  const [name, setName] = useState(initialTree?.name ?? '');
  const [category, setCategory] = useState<TreeCategory>(initialTree?.category ?? 'Fruitier');
  const [generalNote, setGeneralNote] = useState(initialTree?.generalNote ?? '');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave({
      id: initialTree?.id,
      name: name.trim(),
      category,
      generalNote: generalNote.trim() || undefined,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[1px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tree-modal-title"
      onClick={onClose}
    >
      <div
        className="bg-[var(--surface-bg)] text-[var(--text-primary)] border border-[var(--border-subtle)] rounded-lg w-full max-w-md shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
          <h2 id="tree-modal-title" className="text-lg font-semibold text-[var(--text-primary)]">
            {isNew ? 'Ajouter un arbre ou un poste' : `Modifier « ${initialTree.name} »`}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] rounded-md"
            aria-label="Fermer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label htmlFor="tree-name" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Nom de l’arbre ou de la zone
            </label>
            <input
              id="tree-name"
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex. : Poirier, Mirabellier, Haie de laurier..."
              className="w-full px-3 py-2 text-sm bg-[var(--surface-bg)] text-[var(--text-primary)] border border-[var(--border-subtle)] rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <div>
            <span className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">Catégorie</span>
            <div className="grid grid-cols-3 gap-2">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`px-2.5 py-2 text-xs font-medium rounded-md border transition-colors ${
                    category === cat
                      ? 'bg-[var(--accent-soft)] border-emerald-400 text-[var(--accent-text)]'
                      : 'bg-[var(--surface-bg)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="tree-note" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Note générale (optionnel)
            </label>
            <textarea
              id="tree-note"
              rows={2}
              value={generalNote}
              onChange={(e) => setGeneralNote(e.target.value)}
              placeholder="Ex. : Porte-greffe, variété, exposition ou rappel général..."
              className="w-full px-3 py-2 text-sm bg-[var(--surface-bg)] text-[var(--text-primary)] border border-[var(--border-subtle)] rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-[var(--border-subtle)]">
            {!isNew && initialTree && onDelete ? (
              confirmDelete ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onDelete(initialTree.id)}
                    className="px-3 py-1.5 text-xs font-medium bg-red-600 text-white rounded-md hover:bg-red-700"
                  >
                    Confirmer
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-2 py-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    Annuler
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-md"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Supprimer la ligne</span>
                </button>
              )
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-[var(--text-secondary)] bg-[var(--surface-bg)] border border-[var(--border-subtle)] rounded-md hover:bg-[var(--surface-subtle)]"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-medium text-white bg-[var(--accent-bg)] rounded-md hover:bg-[var(--accent-hover)]"
              >
                {isNew ? 'Créer' : 'Enregistrer'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
