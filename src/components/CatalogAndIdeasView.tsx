import React from 'react';
import { Check, Plus } from 'lucide-react';
import type { CatalogTreeTemplate, TreeRow } from '../types/planner';
import { CATALOG_TEMPLATES } from '../data/initialData';
import { formatRangeLabel } from '../utils/yearlessDate';
import { TASK_TYPE_META } from '../utils/taskStyles';

interface CatalogViewProps {
  existingTrees: TreeRow[];
  onImportTemplate: (template: CatalogTreeTemplate) => void;
}

export const CatalogView: React.FC<CatalogViewProps> = ({
  existingTrees,
  onImportTemplate,
}) => {
  const existingNames = new Set(existingTrees.map((t) => t.name.toLowerCase()));

  return (
    <div className="space-y-6">
      <div className="bg-[var(--surface-bg)] border border-[var(--border-subtle)] rounded-lg p-6">
        <h2 className="text-lg font-semibold text-[var(--text-primary)]">
          Catalogue d’essences prêtes à l’emploi
        </h2>
        <p className="mt-1 text-sm text-[var(--text-secondary)] max-w-3xl">
          Ajoutez de nouveaux arbres ou arbustes à votre planning en un clic avec leurs périodes indicatives pour le climat tempéré français, puis ajustez les dates selon votre région.
        </p>

        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {CATALOG_TEMPLATES.map((tpl) => {
            const alreadyPresent = existingNames.has(tpl.name.toLowerCase());
            return (
              <div
                key={tpl.id}
                className="border border-[var(--border-subtle)] rounded-lg p-5 flex flex-col justify-between gap-4 bg-[var(--surface-bg)]"
              >
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-base font-semibold text-[var(--text-primary)]">{tpl.name}</h3>
                    <span className="text-xs text-[var(--text-muted)]">{tpl.category}</span>
                  </div>
                  <p className="mt-1.5 text-sm text-[var(--text-secondary)]">{tpl.summary}</p>

                  <ul className="mt-3 space-y-1.5 border-t border-[var(--border-subtle)]/60 pt-3">
                    {tpl.tasks.map((task, idx) => (
                      <li key={idx} className="text-xs text-[var(--text-secondary)] flex items-center justify-between gap-2">
                        <span className="truncate font-medium">
                          {TASK_TYPE_META[task.type].label} : {task.label}
                        </span>
                        <span className="font-mono tabular-nums text-[var(--text-muted)] shrink-0">
                          {formatRangeLabel(task.start, task.end)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => onImportTemplate(tpl)}
                  className={`w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium rounded-md border transition-colors ${
                    alreadyPresent
                      ? 'bg-[var(--surface-subtle)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:opacity-85'
                      : 'bg-[var(--accent-bg)] border-[var(--accent-bg)] text-white hover:bg-[var(--accent-hover)]'
                  }`}
                >
                  {alreadyPresent ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                      <span>Déjà présent (ajouter un autre)</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-3.5 h-3.5" />
                      <span>Ajouter à mon planning</span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const ImprovementsView: React.FC = () => {
  const improvements = [
    {
      title: '01. Alertes « En ce moment » et compte à rebours sans années',
      implemented: 'Déjà intégré',
      description:
        'Plus besoin de lire tout le tableau à l’œil nu : la synthèse affiche automatiquement ce qui est actif à la date du jour (avec le nombre de jours restants) et ce qui arrive dans les 45 prochains jours.',
    },
    {
      title: '02. Simulateur de date pour anticiper vos week-ends de jardinage',
      implemented: 'Déjà intégré',
      description:
        'Faites glisser le curseur de date dans la barre d’outils pour déplacer la ligne rouge sur n’importe quel jour de l’année (par ex. le 15 mars) et voir immédiatement toutes les tailles qui s’ouvrent à cette date.',
    },
    {
      title: '03. Fiches « Trouvé sur internet » : lien source, méthode et météo',
      implemented: 'Déjà intégré',
      description:
        'Chaque barre colorée stocke vos consignes détaillées (ex. tailler à 2 yeux, ne jamais mettre de goudron de Norvège sur le cerisier), la météo requise (« hors gel », « temps sec ») et le lien vers l’article ou la vidéo d’origine.',
    },
    {
      title: '04. Suivi annuel « Fait cette saison » avec remise à zéro en 1 clic',
      implemented: 'Déjà intégré',
      description:
        'Comme votre calendrier est récurrent sans années, vous pouvez cocher chaque taille une fois réalisée dans le jardin, puis réinitialiser toutes les coches en début d’année suivante.',
    },
    {
      title: '05. Répétitions ou chevauchements d’hiver gérés proprement',
      implemented: 'Déjà intégré',
      description:
        'Si vous ajoutez une tâche de fin novembre à mi-janvier, la barre se découpe automatiquement entre Décembre et Janvier sans casser l’alignement. Et si deux interventions se chevauchent sur un même arbre, elles s’empilent sur deux sous-lignes.',
    },
    {
      title: '06. Prochaines évolutions possibles (selon vos besoins)',
      implemented: 'Pistes futures',
      description:
        'Selon l’usage, on pourrait ajouter : un décalage climatique régional (±15 jours entre Nord et Sud de la France), des rappels calendrier exportables (.ics pour Google Calendar / Apple Calendrier), ou un historique photo avant/après taille pour suivre la forme de chaque arbre d’année en année.',
    },
  ];

  return (
    <div className="bg-[var(--surface-bg)] border border-[var(--border-subtle)] rounded-lg p-6">
      <h2 className="text-lg font-semibold text-[var(--text-primary)]">
        Améliorations par rapport au tableur Excel
      </h2>
      <p className="mt-1 text-sm text-[var(--text-secondary)] max-w-3xl">
        Voici les améliorations déjà intégrées dans cette application à partir de votre capture, ainsi que quelques pistes si vous souhaitez aller encore plus loin.
      </p>

      <div className="mt-6 divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)]">
        {improvements.map((item) => (
          <div key={item.title} className="py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="max-w-3xl">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">{item.title}</h3>
              <p className="mt-1 text-sm text-[var(--text-secondary)] leading-relaxed">{item.description}</p>
            </div>
            <span
              className={`text-xs font-medium shrink-0 whitespace-nowrap ${
                item.implemented === 'Déjà intégré' ? 'text-[var(--accent-text)]' : 'text-[var(--text-muted)]'
              }`}
            >
              {item.implemented}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};
