import React, { useEffect, useState } from 'react';
import {
  FileText,
  Link2,
  FolderOpen,
  Trash2,
  Plus,
  CheckCircle2,
  AlertCircle,
  Eye,
  Upload,
} from 'lucide-react';
import type { AttachmentItem, MediaAsset } from '../../types';
import { getPdfEmbedInfo } from '../../lib/courseStudio';
import { formatBytes, isValidHttpsUrl } from '../../lib/videoUtils';
import { PdfPreview } from '../VideoPlayer';

interface PdfAttachmentsFieldProps {
  documents: AttachmentItem[];
  mediaAssets: MediaAsset[];
  onChange: (next: AttachmentItem[]) => void;
  notify?: (type: 'ok' | 'err', text: string) => void;
}

export const PdfAttachmentsField: React.FC<PdfAttachmentsFieldProps> = ({
  documents,
  mediaAssets,
  onChange,
  notify,
}) => {
  const [tab, setTab] = useState<'link' | 'local' | 'library'>('link');
  const [docTitle, setDocTitle] = useState('');
  const [docUrl, setDocUrl] = useState('');
  const [allowDownload, setAllowDownload] = useState(true);
  const [previewDocUrl, setPreviewDocUrl] = useState<string | null>(null);

  // Honest local PDF file inspector (never stored as Base64 in Firestore, never fake-uploaded)
  const [localPdf, setLocalPdf] = useState<{
    name: string;
    sizeBytes: number;
    objectUrl: string;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (localPdf?.objectUrl) URL.revokeObjectURL(localPdf.objectUrl);
    };
  }, [localPdf]);

  const pdfLibrary = mediaAssets.filter(
    (m) => m.kind === 'pdf' || m.kind === 'document' || m.kind === 'external_link',
  );
  const pdfInfo = getPdfEmbedInfo(docUrl);

  const handleSelectLocalPdf = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (localPdf?.objectUrl) URL.revokeObjectURL(localPdf.objectUrl);
    const objectUrl = URL.createObjectURL(file);
    setLocalPdf({ name: file.name, sizeBytes: file.size, objectUrl });
    if (!docTitle.trim()) {
      setDocTitle(file.name.replace(/\.[^/.]+$/, '').slice(0, 120));
    }
    e.target.value = '';
  };

  const addExternalPdf = () => {
    const clean = docUrl.trim();
    if (!clean || !isValidHttpsUrl(clean) || pdfInfo.kind === 'invalid') {
      notify?.('err', 'Saisissez un lien PDF HTTPS ou Google Drive valide.');
      return;
    }
    const nextItem: AttachmentItem = {
      title: docTitle.trim().slice(0, 120) || 'Document PDF',
      url: clean,
      kind: 'pdf',
      sourceType: 'external',
      fileName: localPdf?.name || undefined,
      sizeBytes: localPdf?.sizeBytes || undefined,
      mimeType: 'application/pdf',
      allowDownload,
      role: 'resource',
    };
    onChange([...documents, nextItem]);
    setDocTitle('');
    setDocUrl('');
    notify?.('ok', 'Document PDF associé à la leçon.');
  };

  return (
    <div className="rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-canvas-light dark:bg-canvas-dark p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold text-stone-800 dark:text-stone-100 flex items-center gap-1.5">
          <FileText className="w-4 h-4 text-terracotta-600 dark:text-terracotta-400" />
          Documents et fichiers PDF ({documents.length})
        </p>
        <span className="text-[11px] text-stone-500 dark:text-stone-400">
          Facultatif · Plusieurs fichiers possibles
        </span>
      </div>

      {/* Existing attached documents */}
      {documents.length > 0 && (
        <div className="space-y-2">
          {documents.map((docItem, idx) => (
            <div key={idx} className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 rounded-xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark text-xs">
                <div className="min-w-0">
                  <p className="font-medium text-stone-900 dark:text-stone-100 truncate">
                    {docItem.title}
                  </p>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400">
                    {docItem.sourceType === 'uploaded' ? 'Importé (Storage)' : 'Lien externe HTTPS / Drive'}
                    {docItem.sizeBytes ? ` · ${formatBytes(docItem.sizeBytes)}` : ''}
                    {docItem.allowDownload === false ? ' · Lecture seule' : ' · Téléchargement autorisé'}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewDocUrl((prev) => (prev === docItem.url ? null : docItem.url))
                    }
                    className="inline-flex items-center gap-1 text-forest-600 dark:text-emerald-400 hover:underline cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    {previewDocUrl === docItem.url ? 'Fermer' : 'Aperçu'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onChange(documents.filter((_, i) => i !== idx))}
                    className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Retirer
                  </button>
                </div>
              </div>
              {previewDocUrl === docItem.url && (
                <PdfPreview
                  url={docItem.url}
                  title={docItem.title}
                  allowDownload={docItem.allowDownload !== false}
                  compact
                />
              )}
            </div>
          ))}
        </div>
      )}

      {/* Mode tabs */}
      <div className="flex flex-wrap gap-1">
        {[
          { id: 'link', label: 'Lien PDF / Google Drive', icon: Link2 },
          { id: 'local', label: 'Vérifier un PDF local', icon: Upload },
          { id: 'library', label: `Bibliothèque (${pdfLibrary.length})`, icon: FolderOpen },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as typeof tab)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded-lg border transition-colors cursor-pointer ${
                tab === item.id
                  ? 'border-forest-600 bg-forest-600 text-white'
                  : 'border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark text-stone-600 dark:text-stone-300'
              }`}
            >
              <Icon className="w-3 h-3" />
              {item.label}
            </button>
          );
        })}
      </div>

      {tab === 'link' && (
        <div className="space-y-2.5">
          <input
            type="text"
            placeholder="Titre du document (ex. Fiche exercices – Verbes en -AR)"
            value={docTitle}
            onChange={(e) => setDocTitle(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-surface-light dark:bg-surface-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
          />
          <input
            type="url"
            placeholder="https://drive.google.com/file/d/.../view ou URL PDF HTTPS directe"
            value={docUrl}
            onChange={(e) => setDocUrl(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-surface-light dark:bg-surface-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
          />
          {docUrl.trim() && (
            pdfInfo.kind === 'invalid' ? (
              <p className="text-[11px] text-amber-700 dark:text-amber-300 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" />
                Veuillez utiliser un lien commençant par https://
              </p>
            ) : (
              <p className="text-[11px] text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Détecté : {pdfInfo.label} (lecteur intégré actif)
              </p>
            )
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-[11px] text-stone-600 dark:text-stone-300">
              <input
                type="checkbox"
                checked={allowDownload}
                onChange={(e) => setAllowDownload(e.target.checked)}
              />
              Autoriser le téléchargement
            </label>
            <button
              type="button"
              onClick={addExternalPdf}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-forest-600 hover:bg-forest-700 rounded-lg cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Joindre ce PDF
            </button>
          </div>
        </div>
      )}

      {tab === 'local' && (
        <div className="space-y-3">
          <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/25 p-3 text-[11px] text-amber-950 dark:text-amber-200 leading-relaxed">
            <strong>Information stockage gratuit :</strong> Firebase Storage exige le forfait Blaze et Cloudflare R2 exige une carte bancaire. Pour ne rien payer et ne jamais saturer Firestore, aucun PDF n’est envoyé en Base64. Sélectionnez ici un PDF pour vérifier son nom, sa taille et son aperçu, puis déposez-le dans <strong>Google Drive</strong> (15 Go gratuits, sans carte) en partage « Tous les utilisateurs disposant du lien » et collez le lien dans l’onglet <strong>Lien PDF / Google Drive</strong>.
          </div>

          <label className="flex flex-col items-center justify-center gap-1.5 p-4 border border-dashed border-stone-300 dark:border-emerald-900/70 rounded-xl bg-surface-light dark:bg-surface-dark cursor-pointer hover:border-forest-600 transition-colors">
            <Upload className="w-4 h-4 text-stone-400" />
            <span className="text-xs font-medium text-stone-700 dark:text-stone-200 text-center">
              Choisir un PDF sur mon ordinateur ou téléphone (aperçu local)
            </span>
            <input
              type="file"
              accept="application/pdf,.pdf"
              onChange={handleSelectLocalPdf}
              className="hidden"
            />
          </label>

          {localPdf && (
            <div className="space-y-2 rounded-xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <p className="font-semibold text-stone-900 dark:text-stone-100 truncate">
                    {localPdf.name}
                  </p>
                  <p className="text-[11px] text-amber-700 dark:text-amber-300">
                    Aperçu local non publié · {formatBytes(localPdf.sizeBytes)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setLocalPdf(null)}
                  className="text-rose-600 dark:text-rose-400 text-[11px] hover:underline cursor-pointer"
                >
                  Fermer l’aperçu
                </button>
              </div>
              <object
                data={localPdf.objectUrl}
                type="application/pdf"
                aria-label={localPdf.name}
                className="w-full h-56 rounded-lg bg-stone-100 dark:bg-stone-900"
              >
                <p className="p-4 text-xs text-stone-500">
                  Aperçu PDF intégré indisponible sur ce navigateur mobile.
                </p>
              </object>
            </div>
          )}
        </div>
      )}

      {tab === 'library' && (
        <div className="space-y-2">
          {pdfLibrary.length === 0 ? (
            <p className="text-xs text-stone-500">
              Aucun document dans la bibliothèque. Ajoutez-en un dans « Documents PDF » ou collez un lien HTTPS / Google Drive.
            </p>
          ) : (
            <select
              value=""
              onChange={(e) => {
                const found = pdfLibrary.find((m) => m.id === e.target.value);
                if (!found) return;
                onChange([
                  ...documents,
                  {
                    title: found.title,
                    url: found.url,
                    kind: found.kind,
                    sourceType: found.storagePath ? 'uploaded' : 'external',
                    sizeBytes: found.sizeBytes,
                    mimeType: found.mimeType,
                    allowDownload: true,
                    role: 'resource',
                  },
                ]);
                notify?.('ok', `Document « ${found.title} » joint à la leçon.`);
              }}
              className="w-full px-3 py-2 text-xs bg-surface-light dark:bg-surface-dark border border-stone-300 dark:border-emerald-900/60 rounded-lg"
            >
              <option value="">Choisir un document dans la bibliothèque…</option>
              {pdfLibrary.map((m) => (
                <option key={m.id} value={m.id}>
                  [{m.level}] {m.title}
                </option>
              ))}
            </select>
          )}
        </div>
      )}
    </div>
  );
};
