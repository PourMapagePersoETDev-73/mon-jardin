import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, Github, Laptop, QrCode, RefreshCw, Smartphone } from 'lucide-react';
import type { TreeRow } from '../types/planner';
import type { UpdateCheckStatus } from '../hooks/useAppUpdate';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { PWAInstallButton } from './PWAInstallButton';

interface ShareAndDeployViewProps {
  trees: TreeRow[];
  version: string;
  hasUpdateReady: boolean;
  updateStatus: UpdateCheckStatus;
  onCheckOrApplyUpdate: () => void;
}

function encodeTreesToHash(trees: TreeRow[]): string {
  const json = JSON.stringify(trees);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export const ShareAndDeployView: React.FC<ShareAndDeployViewProps> = ({
  trees,
  version,
  hasUpdateReady,
  updateStatus,
  onCheckOrApplyUpdate,
}) => {
  const defaultBaseUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://votre-pseudo.github.io/mon-jardin/';

  const [targetUrl, setTargetUrl] = useState(defaultBaseUrl);
  const [includePlanningData, setIncludePlanningData] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrError, setQrError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const { isInstallable, isInstalled } = usePWAInstall();

  const finalShareUrl = useMemo(() => {
    const clean = targetUrl.trim() || defaultBaseUrl;
    if (!includePlanningData) return clean;
    try {
      const encoded = encodeTreesToHash(trees);
      const baseWithoutHash = clean.split('#')[0];
      return `${baseWithoutHash}#planning=${encoded}`;
    } catch {
      return clean;
    }
  }, [targetUrl, includePlanningData, trees, defaultBaseUrl]);

  const tooLongForQr = finalShareUrl.length > 2600;

  useEffect(() => {
    let active = true;
    if (tooLongForQr) {
      setQrDataUrl('');
      setQrError(
        'Votre planning contient beaucoup de notes pour un seul QR code. Décochez « Inclure mes données » et utilisez plutôt le bouton Sauvegarder (.json).'
      );
      return;
    }
    setQrError(null);
    QRCode.toDataURL(finalShareUrl, {
      width: 280,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrError('Impossible de générer le QR code pour cette adresse.');
      });
    return () => {
      active = false;
    };
  }, [finalShareUrl, tooLongForQr]);

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(finalShareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Clipboard blocked in some iframe contexts
    }
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = 'mon-jardin-qr-code.png';
    a.click();
  };

  return (
    <div className="space-y-6">
      {/* Section 1: QR Code Sharing */}
      <section className="bg-[var(--surface-bg)] border border-[var(--border-subtle)] rounded-lg p-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Controls & Explanation */}
          <div className="lg:col-span-7 space-y-5">
            <div>
              <h2 className="text-lg font-semibold text-[var(--text-primary)] flex items-center gap-2">
                <QrCode className="w-5 h-5 text-[var(--accent-text)] shrink-0" aria-hidden="true" />
                <span>Partager Mon Jardin par QR Code</span>
              </h2>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                Scannez ce QR code avec votre téléphone pour ouvrir directement l’application dans votre jardin ou l’envoyer à un proche.
              </p>
            </div>

            <div>
              <label htmlFor="share-url-input" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Adresse de l’application (modifiable, par ex. votre URL GitHub Pages)
              </label>
              <div className="flex flex-wrap gap-2">
                <input
                  id="share-url-input"
                  type="url"
                  value={targetUrl}
                  onChange={(e) => setTargetUrl(e.target.value)}
                  placeholder="https://votre-pseudo.github.io/mon-jardin/"
                  className="flex-1 min-w-[220px] px-3 py-2 text-sm bg-[var(--surface-bg)] text-[var(--text-primary)] border border-[var(--border-subtle)] rounded-md font-mono focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
                <button
                  type="button"
                  onClick={() => setTargetUrl(defaultBaseUrl)}
                  className="px-3 py-2 text-xs font-medium text-[var(--text-secondary)] bg-[var(--surface-subtle)] border border-[var(--border-subtle)] rounded-md hover:opacity-85 whitespace-nowrap"
                >
                  URL actuelle
                </button>
              </div>
            </div>

            <label className="flex items-start gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includePlanningData}
                onChange={(e) => setIncludePlanningData(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-emerald-700 rounded"
              />
              <span className="text-sm text-[var(--text-secondary)]">
                <strong className="font-medium text-[var(--text-primary)]">
                  Inclure mes arbres et notes actuels dans le lien
                </strong>
                <span className="block text-xs text-[var(--text-muted)] mt-0.5">
                  Pratique pour transférer votre planning personnalisé d’un ordinateur vers votre téléphone sans compte ni serveur.
                </span>
              </span>
            </label>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleCopyUrl}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[var(--accent-bg)] hover:bg-[var(--accent-hover)] rounded-md transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Lien copié' : 'Copier le lien'}</span>
              </button>

              {qrDataUrl && (
                <button
                  type="button"
                  onClick={handleDownloadQr}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[var(--text-secondary)] bg-[var(--surface-bg)] border border-[var(--border-subtle)] hover:bg-[var(--surface-subtle)] rounded-md transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Télécharger le QR Code (PNG)</span>
                </button>
              )}
            </div>
          </div>

          {/* Right: Crisp Scannable QR Preview */}
          <div className="lg:col-span-5 flex flex-col items-center justify-center p-6 bg-[var(--surface-subtle)] border border-[var(--border-subtle)] rounded-lg">
            {qrError ? (
              <p className="text-xs text-red-600 dark:text-red-400 text-center max-w-xs">{qrError}</p>
            ) : qrDataUrl ? (
              <>
                <div className="p-3 bg-white rounded-lg border border-slate-200 shadow-xs">
                  <img
                    src={qrDataUrl}
                    alt="QR Code pour ouvrir Mon Jardin"
                    className="w-52 h-52 block"
                  />
                </div>
                <p className="mt-3 text-xs font-medium text-[var(--text-primary)]">
                  Mon Jardin · Planning annuel
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--text-muted)] text-center max-w-xs truncate">
                  {targetUrl}
                </p>
              </>
            ) : (
              <div className="w-52 h-52 flex items-center justify-center text-xs text-[var(--text-muted)]">
                Génération du QR Code…
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Section 2: Install on Android, iOS & PC */}
      <section className="bg-[var(--surface-bg)] border border-[var(--border-subtle)] rounded-lg p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              Installer et mettre à jour ({version})
            </h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Mon Jardin est une application web installable (PWA) : elle s’ouvre en plein écran comme une vraie appli et fonctionne même hors connexion dans le jardin.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onCheckOrApplyUpdate}
              disabled={updateStatus === 'checking'}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-md border transition-colors whitespace-nowrap ${
                hasUpdateReady
                  ? 'bg-[var(--accent-bg)] border-[var(--accent-bg)] text-white hover:bg-[var(--accent-hover)]'
                  : 'text-[var(--text-secondary)] bg-[var(--surface-bg)] border-[var(--border-subtle)] hover:bg-[var(--surface-subtle)]'
              }`}
            >
              <RefreshCw
                className={`w-4 h-4 ${updateStatus === 'checking' ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>
                {hasUpdateReady
                  ? 'Installer la mise à jour'
                  : updateStatus === 'checking'
                  ? 'Vérification…'
                  : updateStatus === 'up-to-date'
                  ? `À jour (${version})`
                  : updateStatus === 'offline'
                  ? 'Hors ligne'
                  : 'Mettre à jour'}
              </span>
            </button>
            {isInstalled ? (
              <span className="text-xs font-medium text-[var(--accent-text)]">
                Installée sur cet appareil
              </span>
            ) : (
              <PWAInstallButton />
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
          <div className="p-4 bg-[var(--surface-subtle)] border border-[var(--border-subtle)] rounded-md space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
              <Smartphone className="w-4 h-4 text-[var(--accent-text)]" aria-hidden="true" />
              <span>Sur Android (Chrome)</span>
            </div>
            <ol className="text-xs text-[var(--text-secondary)] space-y-1.5 list-decimal list-inside leading-relaxed">
              <li>Ouvrez le lien de l’application dans <strong>Google Chrome</strong>.</li>
              <li>
                {isInstallable
                  ? 'Appuyez sur le bouton vert « Installer l’appli » ci-dessus.'
                  : 'Appuyez sur le menu ⋮ en haut à droite.'}
              </li>
              <li>Touchez <strong>Installer l’application</strong> (ou <em>Ajouter à l’écran d’accueil</em>).</li>
            </ol>
          </div>

          <div className="p-4 bg-[var(--surface-subtle)] border border-[var(--border-subtle)] rounded-md space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
              <Laptop className="w-4 h-4 text-[var(--accent-text)]" aria-hidden="true" />
              <span>Sur PC (Windows / Mac / Linux)</span>
            </div>
            <ol className="text-xs text-[var(--text-secondary)] space-y-1.5 list-decimal list-inside leading-relaxed">
              <li>Ouvrez l’application dans <strong>Chrome</strong> ou <strong>Microsoft Edge</strong>.</li>
              <li>Cliquez sur l’icône d’installation à droite de la barre d’adresse (écran avec une flèche).</li>
              <li>Cliquez sur <strong>Installer</strong> : l’icône apparaît sur votre bureau et dans le menu Démarrer.</li>
            </ol>
          </div>

          <div className="p-4 bg-[var(--surface-subtle)] border border-[var(--border-subtle)] rounded-md space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
              <Smartphone className="w-4 h-4 text-[var(--accent-text)]" aria-hidden="true" />
              <span>Sur iPhone / iPad (Safari)</span>
            </div>
            <ol className="text-xs text-[var(--text-secondary)] space-y-1.5 list-decimal list-inside leading-relaxed">
              <li>Ouvrez le lien dans <strong>Safari</strong>.</li>
              <li>Appuyez sur l’icône <strong>Partager</strong> (carré avec flèche vers le haut).</li>
              <li>Choisissez <strong>Sur l’écran d’accueil</strong> puis <strong>Ajouter</strong>.</li>
            </ol>
          </div>
        </div>
      </section>

      {/* Section 3: Put it on your GitHub Page */}
      <section className="bg-[var(--surface-bg)] border border-[var(--border-subtle)] rounded-lg p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Github className="w-5 h-5 text-[var(--accent-text)] shrink-0" aria-hidden="true" />
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">
            Héberger gratuitement sur votre page GitHub (GitHub Pages)
          </h2>
        </div>
        <p className="text-sm text-[var(--text-secondary)]">
          Le fichier automatique <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-[var(--surface-subtle)]">.github/workflows/deploy.yml</code> est déjà prêt dans le projet pour compiler et publier l’application sans serveur.
        </p>

        <ol className="space-y-2.5 text-sm text-[var(--text-secondary)] list-decimal list-inside leading-relaxed">
          <li>
            Créez un dépôt sur GitHub (par exemple <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-[var(--surface-subtle)]">mon-jardin</code>) sur la branche <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-[var(--surface-subtle)]">main</code>.
          </li>
          <li>
            Envoyez les fichiers du projet sur ce dépôt (<code className="font-mono text-xs px-1.5 py-0.5 rounded bg-[var(--surface-subtle)]">git push -u origin main</code> ou via l’export GitHub).
          </li>
          <li>
            Sur GitHub, ouvrez <strong>Settings → Pages</strong>, puis dans <strong>Source</strong> choisissez <strong>GitHub Actions</strong>.
          </li>
          <li>
            Après 1 minute, votre appli est en ligne à l’adresse <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-[var(--surface-subtle)]">https://votre-pseudo.github.io/mon-jardin/</code> : collez-la dans le champ QR code ci-dessus pour l’installer sur votre téléphone !
          </li>
        </ol>
      </section>
    </div>
  );
};
