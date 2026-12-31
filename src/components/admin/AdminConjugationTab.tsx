import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCopy,
  Edit3,
  Eye,
  Loader2,
  Monitor,
  Plus,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { CEFR_LEVELS, type CEFRLevel, type Lesson } from '../../types';
import type {
  ConjugationFormEntry,
  TenseKey,
  UsageRegister,
  VariantDisplayMode,
  VerbCategoryType,
  VerbEntry,
  VerbExtraTable,
  VerbGroup,
  VerbReviewStatus,
} from '../../types/conjugation';
import {
  buildVerbLessonSnippet,
  detectVerbGroup,
  formatVerbWithMeaning,
  generateRegularConjugation,
  getEffectiveTenses,
  MOODS_META,
  searchVerbs,
  slugifyVerbId,
  TENSES_META,
  USAGE_REGISTER_LABELS,
  VERB_CATEGORY_LABELS,
  VERB_EXPLANATION_MAX,
  VERB_REVIEW_STATUS_META,
} from '../../lib/conjugationEngine';
import {
  adminDeleteVerb,
  adminSaveVerb,
  mergeVerbCatalog,
} from '../../lib/conjugationService';
import { VerbDetailPanel } from '../VerbDetailPanel';
import { ConfirmDialog } from '../ConfirmDialog';

interface AdminConjugationTabProps {
  adminUid: string;
  lessons: Lesson[];
  onRefresh: () => Promise<void>;
  notify: (type: 'ok' | 'err', text: string) => void;
}

function createEmptyVerb(): VerbEntry {
  return {
    id: '',
    infinitive: '',
    frTranslation: '',
    verbTypes: ['regulier'],
    group: '-AR',
    levels: ['A1'],
    primaryLevel: 'A1',
    variant: 'BOTH',
    reviewStatus: 'draft',
    prepositions: [],
    constructions: [],
    uses: [],
    examples: [],
    grammarNotes: '',
    francophoneMistakes: [],
    idioms: [],
    ptVsBrNotes: '',
    autoRegular: true,
    tenses: {},
    extraTables: [],
    order: 500,
    source: 'firestore',
  };
}

const DEFAULT_PRONOUNS = [
  'eu',
  'tu',
  'ele / ela / você',
  'nós',
  'vós',
  'eles / elas / vocês',
];

export const AdminConjugationTab: React.FC<AdminConjugationTabProps> = ({
  adminUid,
  lessons,
  onRefresh,
  notify,
}) => {
  const allVerbs = useMemo(() => mergeVerbCatalog(lessons, true), [lessons]);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<VerbReviewStatus | 'ALL'>('ALL');
  const [levelFilter, setLevelFilter] = useState<CEFRLevel | 'ALL'>('ALL');
  const [editingVerb, setEditingVerb] = useState<VerbEntry | null>(null);
  const [editTenseKey, setEditTenseKey] = useState<TenseKey>('presente');
  const [busy, setBusy] = useState(false);

  const [previewVerb, setPreviewVerb] = useState<VerbEntry | null>(null);
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [previewVariant, setPreviewVariant] = useState<VariantDisplayMode>('BOTH');
  const [deleteTarget, setDeleteTarget] = useState<VerbEntry | null>(null);

  // Quick comma/line helpers stored as text while editing
  const [secondaryMeaningsInput, setSecondaryMeaningsInput] = useState('');
  const [prepsInput, setPrepsInput] = useState('');
  const [constructionsInput, setConstructionsInput] = useState('');
  const [usesInput, setUsesInput] = useState('');
  const [mistakesInput, setMistakesInput] = useState('');

  const filtered = useMemo(() => {
    return searchVerbs(allVerbs, search, {
      status: statusFilter,
      level: levelFilter,
    }).map((r) => r.verb);
  }, [allVerbs, search, statusFilter, levelFilter]);

  const counts = useMemo(() => {
    return {
      total: allVerbs.length,
      published: allVerbs.filter((v) => v.reviewStatus === 'published').length,
      validated: allVerbs.filter((v) => v.reviewStatus === 'validated').length,
      draft: allVerbs.filter((v) => v.reviewStatus === 'draft').length,
      firestore: allVerbs.filter((v) => v.source === 'firestore').length,
    };
  }, [allVerbs]);

  const startEdit = (verb: VerbEntry) => {
    const clone: VerbEntry = JSON.parse(JSON.stringify(verb));
    setEditingVerb(clone);
    setSecondaryMeaningsInput((clone.secondaryMeanings || []).join(', '));
    setPrepsInput(clone.prepositions.join(', '));
    setConstructionsInput(clone.constructions.join('\n'));
    setUsesInput(clone.uses.join('\n'));
    setMistakesInput(clone.francophoneMistakes.join('\n'));
    setEditTenseKey('presente');
  };

  const startCreate = () => {
    const fresh = createEmptyVerb();
    setEditingVerb(fresh);
    setSecondaryMeaningsInput('');
    setPrepsInput('');
    setConstructionsInput('');
    setUsesInput('');
    setMistakesInput('');
    setEditTenseKey('presente');
  };

  const materializeDraft = (overrideStatus?: VerbReviewStatus): VerbEntry | null => {
    if (!editingVerb) return null;
    const inf = editingVerb.infinitive.trim();
    const fr = editingVerb.frTranslation.trim();
    if (!inf || !fr) {
      notify('err', 'Veuillez renseigner au moins l’infinitif portugais et la traduction française.');
      return null;
    }
    const levels = editingVerb.levels.length > 0 ? editingVerb.levels : [editingVerb.primaryLevel];
    const nextStatus = overrideStatus || editingVerb.reviewStatus;
    const secondaryMeanings = secondaryMeaningsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const cleanedSenses = (editingVerb.senses || []).filter(
      (s) => s.meaning.trim() && s.examplePt.trim(),
    );
    return {
      ...editingVerb,
      id: editingVerb.id || slugifyVerbId(inf),
      infinitive: inf,
      frTranslation: fr,
      secondaryMeanings: secondaryMeanings.length > 0 ? secondaryMeanings : undefined,
      senses: cleanedSenses.length > 0 ? cleanedSenses : undefined,
      levels,
      primaryLevel: levels[0],
      prepositions: prepsInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      constructions: constructionsInput
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      uses: usesInput
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      francophoneMistakes: mistakesInput
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      reviewStatus: nextStatus,
      ...(nextStatus === 'validated' || nextStatus === 'published'
        ? { validatedBy: adminUid, validatedAt: new Date().toISOString() }
        : {}),
    };
  };

  const handleSave = async (targetStatus: VerbReviewStatus) => {
    const payload = materializeDraft(targetStatus);
    if (!payload) return;
    setBusy(true);
    try {
      await adminSaveVerb(adminUid, payload);
      await onRefresh();
      setEditingVerb(null);
      const label =
        targetStatus === 'published'
          ? 'Fiche publiée aux apprenants.'
          : targetStatus === 'validated'
            ? 'Fiche enregistrée comme validée (non publiée).'
            : 'Brouillon enregistré dans Firestore.';
      notify('ok', label);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erreur lors de la sauvegarde du verbe.';
      notify('err', msg);
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateRegular = () => {
    if (!editingVerb || !editingVerb.infinitive.trim()) {
      notify('err', 'Saisissez d’abord l’infinitif du verbe.');
      return;
    }
    const detected = detectVerbGroup(editingVerb.infinitive);
    if (detected !== '-AR' && detected !== '-ER' && detected !== '-IR') {
      notify('err', 'La génération automatique s’applique aux verbes réguliers en -AR, -ER ou -IR.');
      return;
    }
    const generated = generateRegularConjugation(editingVerb.infinitive, detected);
    setEditingVerb({
      ...editingVerb,
      group: detected,
      autoRegular: true,
      tenses: generated,
    });
    notify('ok', `Formes régulières générées pour « ${editingVerb.infinitive} » (${detected}). Relisez-les avant de valider !`);
  };

  const handleDelete = async () => {
    if (!deleteTarget?.firestoreId) {
      setDeleteTarget(null);
      return;
    }
    setBusy(true);
    try {
      await adminDeleteVerb(deleteTarget.firestoreId);
      await onRefresh();
      notify('ok', `La surcharge Firestore pour « ${deleteTarget.infinitive} » a été supprimée.`);
      setDeleteTarget(null);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Suppression impossible.');
    } finally {
      setBusy(false);
    }
  };

  const handleCopySnippet = async (verb: VerbEntry) => {
    try {
      await navigator.clipboard.writeText(buildVerbLessonSnippet(verb, 'BOTH'));
      notify('ok', `Tableau de « ${verb.infinitive} » copié (Markdown prêt à coller dans une leçon).`);
    } catch {
      notify('err', 'Impossible d’accéder au presse-papiers.');
    }
  };

  const toggleLevel = (lvl: CEFRLevel) => {
    if (!editingVerb) return;
    const exists = editingVerb.levels.includes(lvl);
    const next = exists
      ? editingVerb.levels.filter((l) => l !== lvl)
      : [...editingVerb.levels, lvl];
    const safeNext = next.length > 0 ? next : [lvl];
    setEditingVerb({ ...editingVerb, levels: safeNext, primaryLevel: safeNext[0] });
  };

  const toggleType = (type: VerbCategoryType) => {
    if (!editingVerb) return;
    const exists = editingVerb.verbTypes.includes(type);
    const next = exists
      ? editingVerb.verbTypes.filter((t) => t !== type)
      : [...editingVerb.verbTypes, type];
    setEditingVerb({ ...editingVerb, verbTypes: next.length > 0 ? next : [type] });
  };

  const getEditableRows = (verb: VerbEntry, tKey: TenseKey): ConjugationFormEntry[] => {
    const existing = verb.tenses[tKey];
    if (existing && existing.length > 0) return existing;
    const eff = getEffectiveTenses(verb)[tKey];
    if (eff && eff.length > 0) return eff.map((r) => ({ ...r }));
    return DEFAULT_PRONOUNS.map((pronoun) => ({ pronoun, pt: '' }));
  };

  const updateFormRow = (
    tKey: TenseKey,
    idx: number,
    patch: Partial<ConjugationFormEntry>,
  ) => {
    if (!editingVerb) return;
    const rows = getEditableRows(editingVerb, tKey).map((r) => ({ ...r }));
    rows[idx] = { ...rows[idx], ...patch };
    setEditingVerb({
      ...editingVerb,
      tenses: { ...editingVerb.tenses, [tKey]: rows },
    });
  };

  const addExtraTable = () => {
    if (!editingVerb) return;
    const next: VerbExtraTable = {
      id: `tbl-${Date.now()}`,
      title: 'Nouveau tableau complémentaire',
      subtitle: '',
      rows: [{ pronoun: 'eu', pt: '' }],
    };
    setEditingVerb({
      ...editingVerb,
      extraTables: [...(editingVerb.extraTables || []), next],
    });
  };

  const estimatedSize = useMemo(() => {
    if (!editingVerb) return 0;
    try {
      return JSON.stringify(editingVerb).length;
    } catch {
      return 0;
    }
  }, [editingVerb]);

  // ========== EDITOR VIEW ==========
  if (editingVerb) {
    const currentRows = getEditableRows(editingVerb, editTenseKey);
    return (
      <div className="space-y-6">
        <div className="dl-card rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-iris-600 dark:text-iris-400">
                Éditeur pédagogique de conjugaison · Validation humaine avant publication
              </p>
              <h2 className="font-display text-2xl font-semibold text-stone-900 dark:text-stone-50">
                {editingVerb.infinitive
                  ? `Éditer « ${editingVerb.frTranslation ? formatVerbWithMeaning(editingVerb) : editingVerb.infinitive.toUpperCase()} »`
                  : 'Ajouter un nouveau verbe'}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const built = materializeDraft();
                  if (built) setPreviewVerb(built);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-medium rounded-xl border border-stone-200 dark:border-emerald-950/70 text-stone-700 dark:text-stone-200 hover:bg-forest-50 dark:hover:bg-elevated-dark cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                Prévisualiser comme un apprenant
              </button>
              <button
                type="button"
                onClick={() => setEditingVerb(null)}
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-medium rounded-xl border border-stone-200 dark:border-emerald-950/70 text-stone-600 dark:text-stone-300 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Fermer
              </button>
            </div>
          </div>

          {/* Core Identity */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
                Infinitif portugais *
              </label>
              <input
                type="text"
                value={editingVerb.infinitive}
                onChange={(e) => {
                  const inf = e.target.value;
                  setEditingVerb({
                    ...editingVerb,
                    infinitive: inf,
                    group: editingVerb.firestoreId ? editingVerb.group : detectVerbGroup(inf),
                  });
                }}
                placeholder="ex: estudar, pôr, lembrar-se"
                className="w-full px-3 py-2.5 text-sm rounded-xl border border-stone-300 dark:border-emerald-900/70 bg-canvas-light dark:bg-canvas-dark text-stone-900 dark:text-stone-100"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
                Traduction française *
              </label>
              <input
                type="text"
                value={editingVerb.frTranslation}
                onChange={(e) => setEditingVerb({ ...editingVerb, frTranslation: e.target.value })}
                placeholder="ex: étudier, apprendre"
                className="w-full px-3 py-2.5 text-sm rounded-xl border border-stone-300 dark:border-emerald-900/70 bg-canvas-light dark:bg-canvas-dark text-stone-900 dark:text-stone-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
                Groupe verbal
              </label>
              <select
                value={editingVerb.group}
                onChange={(e) => setEditingVerb({ ...editingVerb, group: e.target.value as VerbGroup })}
                className="w-full px-3 py-2.5 text-sm rounded-xl border border-stone-300 dark:border-emerald-900/70 bg-canvas-light dark:bg-canvas-dark text-stone-900 dark:text-stone-100"
              >
                <option value="-AR">-AR</option>
                <option value="-ER">-ER</option>
                <option value="-IR">-IR</option>
                <option value="-OR">-OR</option>
                <option value="irregulier">Irrégulier</option>
              </select>
            </div>
          </div>

          {/* Multi-meaning fields */}
          <div className="rounded-xl border border-stone-200 dark:border-emerald-950/70 bg-canvas-light/50 dark:bg-canvas-dark/40 p-4 space-y-3">
            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
                Sens secondaires / nuances (séparés par virgule — ex: se trouver, devenir, exister)
              </label>
              <input
                type="text"
                value={secondaryMeaningsInput}
                onChange={(e) => setSecondaryMeaningsInput(e.target.value)}
                placeholder="ex: rester, devenir, se trouver"
                className="w-full px-3 py-2 text-sm rounded-xl border border-stone-300 dark:border-emerald-900/70 bg-surface-light dark:bg-surface-dark text-stone-900 dark:text-stone-100"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-stone-600 dark:text-stone-300">
                  Sens détaillés selon le contexte ({(editingVerb.senses || []).length})
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setEditingVerb({
                      ...editingVerb,
                      senses: [
                        ...(editingVerb.senses || []),
                        { meaning: '', context: '', examplePt: '', exampleFr: '' },
                      ],
                    })
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-lg border border-stone-200 dark:border-emerald-950/70 text-forest-700 dark:text-emerald-300 cursor-pointer"
                >
                  <Plus className="w-3 h-3" /> Ajouter un sens
                </button>
              </div>
              {(editingVerb.senses || []).map((sense, sIdx) => (
                <div
                  key={sIdx}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 rounded-lg border border-stone-200 dark:border-emerald-950/60 bg-surface-light dark:bg-surface-dark p-2.5"
                >
                  <input
                    type="text"
                    placeholder="Sens FR (ex: devenir)"
                    value={sense.meaning}
                    onChange={(e) => {
                      const next = [...(editingVerb.senses || [])];
                      next[sIdx] = { ...next[sIdx], meaning: e.target.value };
                      setEditingVerb({ ...editingVerb, senses: next });
                    }}
                    className="sm:col-span-3 px-2 py-1.5 text-xs rounded-lg border border-stone-200 dark:border-emerald-950/70 bg-canvas-light dark:bg-canvas-dark"
                  />
                  <input
                    type="text"
                    placeholder="Contexte (ex: changement d’état)"
                    value={sense.context || ''}
                    onChange={(e) => {
                      const next = [...(editingVerb.senses || [])];
                      next[sIdx] = { ...next[sIdx], context: e.target.value || undefined };
                      setEditingVerb({ ...editingVerb, senses: next });
                    }}
                    className="sm:col-span-3 px-2 py-1.5 text-xs rounded-lg border border-stone-200 dark:border-emerald-950/70 bg-canvas-light dark:bg-canvas-dark"
                  />
                  <input
                    type="text"
                    placeholder="Exemple PT"
                    value={sense.examplePt}
                    onChange={(e) => {
                      const next = [...(editingVerb.senses || [])];
                      next[sIdx] = { ...next[sIdx], examplePt: e.target.value };
                      setEditingVerb({ ...editingVerb, senses: next });
                    }}
                    className="sm:col-span-3 px-2 py-1.5 text-xs rounded-lg border border-stone-200 dark:border-emerald-950/70 bg-canvas-light dark:bg-canvas-dark"
                  />
                  <input
                    type="text"
                    placeholder="Trad. exemple FR"
                    value={sense.exampleFr}
                    onChange={(e) => {
                      const next = [...(editingVerb.senses || [])];
                      next[sIdx] = { ...next[sIdx], exampleFr: e.target.value };
                      setEditingVerb({ ...editingVerb, senses: next });
                    }}
                    className="sm:col-span-2 px-2 py-1.5 text-xs rounded-lg border border-stone-200 dark:border-emerald-950/70 bg-canvas-light dark:bg-canvas-dark"
                  />
                  <button
                    type="button"
                    aria-label="Supprimer le sens"
                    onClick={() =>
                      setEditingVerb({
                        ...editingVerb,
                        senses: (editingVerb.senses || []).filter((_, i) => i !== sIdx),
                      })
                    }
                    className="sm:col-span-1 flex items-center justify-center text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Multi-levels CECRL + Types */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="space-y-2">
              <p className="text-xs font-medium text-stone-600 dark:text-stone-300">
                Niveaux CECRL concernés (choix multiple)
              </p>
              <div className="flex flex-wrap gap-1.5">
                {CEFR_LEVELS.map((lvl) => {
                  const active = editingVerb.levels.includes(lvl);
                  return (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => toggleLevel(lvl)}
                      className={`font-mono text-xs font-semibold px-3 py-1.5 rounded-lg border cursor-pointer ${
                        active
                          ? 'bg-terracotta-500 text-white border-terracotta-500'
                          : 'border-stone-200 dark:border-emerald-950/70 text-stone-600 dark:text-stone-300'
                      }`}
                    >
                      {lvl}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-stone-600 dark:text-stone-300">
                Catégories grammaticales (choix multiple)
              </p>
              <div className="flex flex-wrap gap-1.5">
                {(Object.keys(VERB_CATEGORY_LABELS) as VerbCategoryType[]).map((type) => {
                  const active = editingVerb.verbTypes.includes(type);
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => toggleType(type)}
                      className={`text-[11px] font-medium px-2.5 py-1.5 rounded-lg border cursor-pointer ${
                        active
                          ? 'bg-iris-600 text-white border-iris-600'
                          : 'border-stone-200 dark:border-emerald-950/70 text-stone-600 dark:text-stone-300'
                      }`}
                    >
                      {VERB_CATEGORY_LABELS[type]}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
                Auxiliaire (si pertinent)
              </label>
              <input
                type="text"
                value={editingVerb.auxiliary || ''}
                onChange={(e) => setEditingVerb({ ...editingVerb, auxiliary: e.target.value })}
                placeholder="ex: ter / haver"
                className="w-full px-3 py-2 text-sm rounded-xl border border-stone-300 dark:border-emerald-900/70 bg-canvas-light dark:bg-canvas-dark text-stone-900 dark:text-stone-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
                Prépositions (séparées par virgule)
              </label>
              <input
                type="text"
                value={prepsInput}
                onChange={(e) => setPrepsInput(e.target.value)}
                placeholder="ex: de, com, em, para"
                className="w-full px-3 py-2 text-sm rounded-xl border border-stone-300 dark:border-emerald-900/70 bg-canvas-light dark:bg-canvas-dark text-stone-900 dark:text-stone-100"
              />
            </div>

            <div className="flex items-end gap-3 pb-1">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-stone-700 dark:text-stone-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editingVerb.isFrequent)}
                  onChange={(e) => setEditingVerb({ ...editingVerb, isFrequent: e.target.checked })}
                  className="rounded border-stone-300"
                />
                Verbe fréquent
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-stone-700 dark:text-stone-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editingVerb.autoRegular)}
                  onChange={(e) => setEditingVerb({ ...editingVerb, autoRegular: e.target.checked })}
                  className="rounded border-stone-300"
                />
                Calcul régulier auto
              </label>
            </div>
          </div>

          {/* Conjugation Table Editor */}
          <div className="rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-canvas-light/60 dark:bg-canvas-dark/50 p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-semibold text-stone-900 dark:text-stone-50">
                  Tableaux de conjugaison par mode &amp; temps
                </h3>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  Laissez la colonne « PT-BR » vide si la forme est identique au PT-PT !
                </p>
              </div>
              <button
                type="button"
                onClick={handleGenerateRegular}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl bg-forest-600 hover:bg-forest-700 text-white cursor-pointer"
              >
                <Wand2 className="w-3.5 h-3.5" />
                Générer formes régulières (-AR/-ER/-IR)
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Choisir le temps à éditer"
                value={editTenseKey}
                onChange={(e) => setEditTenseKey(e.target.value as TenseKey)}
                className="px-3 py-2 text-xs font-medium rounded-xl border border-stone-300 dark:border-emerald-900/70 bg-surface-light dark:bg-surface-dark text-stone-900 dark:text-stone-100"
              >
                {MOODS_META.map((mood) => (
                  <optgroup key={mood.key} label={mood.labelFr}>
                    {TENSES_META.filter((t) => t.mood === mood.key).map((t) => (
                      <option key={t.key} value={t.key}>
                        {t.labelFr} ({t.isCompound ? 'composé' : 'simple'})
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>

            <div className="space-y-2 overflow-x-auto">
              <table className="w-full min-w-[600px] text-xs">
                <thead>
                  <tr className="text-left text-stone-500 dark:text-stone-400 border-b border-stone-200 dark:border-emerald-950/70">
                    <th className="py-2 pr-2 font-medium">Pronom</th>
                    <th className="py-2 pr-2 font-medium">Forme PT-PT (ou commune)</th>
                    <th className="py-2 pr-2 font-medium">PT-BR (si différent)</th>
                    <th className="py-2 pr-2 font-medium">Registre</th>
                    <th className="py-2 font-medium text-center">Inusité</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 dark:divide-emerald-950/50">
                  {currentRows.map((row, idx) => (
                    <tr key={idx}>
                      <td className="py-2 pr-2">
                        <input
                          type="text"
                          value={row.pronoun}
                          onChange={(e) => updateFormRow(editTenseKey, idx, { pronoun: e.target.value })}
                          className="w-36 px-2 py-1.5 rounded-lg border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark text-stone-800 dark:text-stone-100"
                        />
                      </td>
                      <td className="py-2 pr-2">
                        <input
                          type="text"
                          disabled={row.missing}
                          value={row.missing ? '—' : row.pt}
                          onChange={(e) => updateFormRow(editTenseKey, idx, { pt: e.target.value })}
                          className="w-36 px-2 py-1.5 rounded-lg border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark text-stone-900 dark:text-stone-100 font-medium disabled:opacity-40"
                        />
                      </td>
                      <td className="py-2 pr-2">
                        <input
                          type="text"
                          disabled={row.missing}
                          value={row.ptBr || ''}
                          placeholder="(identique)"
                          onChange={(e) =>
                            updateFormRow(editTenseKey, idx, {
                              ptBr: e.target.value || undefined,
                            })
                          }
                          className="w-36 px-2 py-1.5 rounded-lg border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark text-iris-700 dark:text-iris-300 disabled:opacity-40"
                        />
                      </td>
                      <td className="py-2 pr-2">
                        <select
                          value={row.register || 'courant'}
                          onChange={(e) =>
                            updateFormRow(editTenseKey, idx, {
                              register:
                                e.target.value === 'courant'
                                  ? undefined
                                  : (e.target.value as UsageRegister),
                            })
                          }
                          className="px-2 py-1.5 rounded-lg border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark text-stone-800 dark:text-stone-100"
                        >
                          {(Object.keys(USAGE_REGISTER_LABELS) as UsageRegister[]).map((reg) => (
                            <option key={reg} value={reg}>
                              {USAGE_REGISTER_LABELS[reg]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2 text-center">
                        <input
                          type="checkbox"
                          checked={Boolean(row.missing)}
                          onChange={(e) =>
                            updateFormRow(editTenseKey, idx, {
                              missing: e.target.checked,
                              pt: e.target.checked ? '—' : '',
                            })
                          }
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pedagogical fields */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
                Notes grammaticales
              </label>
              <textarea
                rows={3}
                value={editingVerb.grammarNotes}
                onChange={(e) => setEditingVerb({ ...editingVerb, grammarNotes: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-xl border border-stone-300 dark:border-emerald-900/70 bg-canvas-light dark:bg-canvas-dark text-stone-900 dark:text-stone-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
                Notes PT-PT vs PT-BR (préciser honnêtement si identique)
              </label>
              <textarea
                rows={3}
                value={editingVerb.ptVsBrNotes}
                onChange={(e) => setEditingVerb({ ...editingVerb, ptVsBrNotes: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-xl border border-stone-300 dark:border-emerald-900/70 bg-canvas-light dark:bg-canvas-dark text-stone-900 dark:text-stone-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
                Constructions (une par ligne)
              </label>
              <textarea
                rows={3}
                value={constructionsInput}
                onChange={(e) => setConstructionsInput(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-stone-300 dark:border-emerald-900/70 bg-canvas-light dark:bg-canvas-dark text-stone-900 dark:text-stone-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
                Emplois principaux (un par ligne)
              </label>
              <textarea
                rows={3}
                value={usesInput}
                onChange={(e) => setUsesInput(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-stone-300 dark:border-emerald-900/70 bg-canvas-light dark:bg-canvas-dark text-stone-900 dark:text-stone-100"
              />
            </div>

            <div className="lg:col-span-2">
              <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
                Erreurs fréquentes des francophones (une par ligne)
              </label>
              <textarea
                rows={2}
                value={mistakesInput}
                onChange={(e) => setMistakesInput(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-stone-300 dark:border-emerald-900/70 bg-canvas-light dark:bg-canvas-dark text-stone-900 dark:text-stone-100"
              />
            </div>
          </div>

          {/* Examples */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-50">
                Exemples contextualisés ({editingVerb.examples.length})
              </h3>
              <button
                type="button"
                onClick={() =>
                  setEditingVerb({
                    ...editingVerb,
                    examples: [...editingVerb.examples, { pt: '', fr: '', tenseLabel: '' }],
                  })
                }
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-stone-200 dark:border-emerald-950/70 text-forest-700 dark:text-emerald-300 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Ajouter un exemple
              </button>
            </div>
            {editingVerb.examples.map((ex, i) => (
              <div
                key={i}
                className="grid grid-cols-1 sm:grid-cols-12 gap-2 rounded-xl border border-stone-200 dark:border-emerald-950/70 p-3 bg-canvas-light/40 dark:bg-canvas-dark/40"
              >
                <input
                  type="text"
                  placeholder="Phrase PT-PT"
                  value={ex.pt}
                  onChange={(e) => {
                    const next = [...editingVerb.examples];
                    next[i] = { ...next[i], pt: e.target.value };
                    setEditingVerb({ ...editingVerb, examples: next });
                  }}
                  className="sm:col-span-4 px-2.5 py-1.5 text-xs rounded-lg border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark"
                />
                <input
                  type="text"
                  placeholder="PT-BR (si différent)"
                  value={ex.ptBr || ''}
                  onChange={(e) => {
                    const next = [...editingVerb.examples];
                    next[i] = { ...next[i], ptBr: e.target.value || undefined };
                    setEditingVerb({ ...editingVerb, examples: next });
                  }}
                  className="sm:col-span-3 px-2.5 py-1.5 text-xs rounded-lg border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark"
                />
                <input
                  type="text"
                  placeholder="Traduction FR"
                  value={ex.fr}
                  onChange={(e) => {
                    const next = [...editingVerb.examples];
                    next[i] = { ...next[i], fr: e.target.value };
                    setEditingVerb({ ...editingVerb, examples: next });
                  }}
                  className="sm:col-span-4 px-2.5 py-1.5 text-xs rounded-lg border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark"
                />
                <button
                  type="button"
                  aria-label="Supprimer l’exemple"
                  onClick={() =>
                    setEditingVerb({
                      ...editingVerb,
                      examples: editingVerb.examples.filter((_, idx) => idx !== i),
                    })
                  }
                  className="sm:col-span-1 flex items-center justify-center text-rose-600 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          {/* Extra Custom Tables */}
          <div className="space-y-2.5 pt-2 border-t border-stone-100 dark:border-emerald-950/60">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-50">
                Tableaux complémentaires personnalisés ({editingVerb.extraTables?.length || 0})
              </h3>
              <button
                type="button"
                onClick={addExtraTable}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-stone-200 dark:border-emerald-950/70 text-forest-700 dark:text-emerald-300 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Ajouter un tableau
              </button>
            </div>
            {(editingVerb.extraTables || []).map((tbl, tIdx) => (
              <div
                key={tbl.id}
                className="rounded-xl border border-stone-200 dark:border-emerald-950/70 p-3 space-y-2 bg-canvas-light/40 dark:bg-canvas-dark/40"
              >
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={tbl.title}
                    onChange={(e) => {
                      const next = [...(editingVerb.extraTables || [])];
                      next[tIdx] = { ...next[tIdx], title: e.target.value };
                      setEditingVerb({ ...editingVerb, extraTables: next });
                    }}
                    className="flex-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setEditingVerb({
                        ...editingVerb,
                        extraTables: (editingVerb.extraTables || []).filter((_, i) => i !== tIdx),
                      })
                    }
                    className="text-rose-600 p-1 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                {tbl.rows.map((r, rIdx) => (
                  <div key={rIdx} className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="Entrée / pronom"
                      value={r.pronoun}
                      onChange={(e) => {
                        const next = [...(editingVerb.extraTables || [])];
                        next[tIdx].rows[rIdx] = { ...r, pronoun: e.target.value };
                        setEditingVerb({ ...editingVerb, extraTables: next });
                      }}
                      className="w-1/3 px-2 py-1 text-xs rounded-lg border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark"
                    />
                    <input
                      type="text"
                      placeholder="Forme PT"
                      value={r.pt}
                      onChange={(e) => {
                        const next = [...(editingVerb.extraTables || [])];
                        next[tIdx].rows[rIdx] = { ...r, pt: e.target.value };
                        setEditingVerb({ ...editingVerb, extraTables: next });
                      }}
                      className="flex-1 px-2 py-1 text-xs rounded-lg border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark"
                    />
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    const next = [...(editingVerb.extraTables || [])];
                    next[tIdx].rows = [...next[tIdx].rows, { pronoun: '', pt: '' }];
                    setEditingVerb({ ...editingVerb, extraTables: next });
                  }}
                  className="text-[11px] font-medium text-forest-700 dark:text-emerald-400 hover:underline cursor-pointer"
                >
                  + Ajouter une ligne
                </button>
              </div>
            ))}
          </div>

          {/* Human Validation & Publication Gate */}
          <div className="rounded-xl border border-iris-200 dark:border-iris-800/60 bg-iris-50/60 dark:bg-iris-950/25 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-iris-900 dark:text-iris-100 space-y-0.5">
              <p className="font-semibold flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                Contrôle qualité linguistique avant publication
              </p>
              <p className="opacity-90">
                Aucune fiche n’est publiée automatiquement. Vérifiez les accents, variantes PT-PT/BR et formes rares avant de cliquer sur « Publier ».
              </p>
              <p className="font-mono text-[10px] opacity-75">
                Taille estimée : ~{estimatedSize} / {VERB_EXPLANATION_MAX} car. (limite Firestore)
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSave('draft')}
                className="px-3.5 py-2 min-h-[40px] text-xs font-medium rounded-xl border border-stone-300 dark:border-emerald-900/70 bg-surface-light dark:bg-surface-dark text-stone-800 dark:text-stone-100 cursor-pointer disabled:opacity-50"
              >
                Enregistrer brouillon
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSave('validated')}
                className="px-3.5 py-2 min-h-[40px] text-xs font-semibold rounded-xl bg-iris-600 hover:bg-iris-700 text-white cursor-pointer disabled:opacity-50"
              >
                Marquer validé
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSave('published')}
                className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] text-xs font-semibold rounded-xl bg-terracotta-500 hover:bg-terracotta-600 text-white cursor-pointer disabled:opacity-50"
              >
                {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                Publier aux apprenants
              </button>
            </div>
          </div>
        </div>

        {/* Preview Modal inside Editor */}
        {previewVerb && (
          <div className="fixed inset-0 z-50 bg-forest-900/75 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-6">
            <div className="w-full max-w-5xl max-h-[92vh] bg-canvas-light dark:bg-canvas-dark rounded-2xl border border-stone-200 dark:border-emerald-950/70 flex flex-col overflow-hidden">
              <div className="px-4 py-3 border-b border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-stone-800 dark:text-stone-100">
                  <Sparkles className="w-4 h-4 text-terracotta-500" />
                  Aperçu apprenant (non publié automatiquement)
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPreviewViewport('desktop')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-lg cursor-pointer ${
                      previewViewport === 'desktop' ? 'bg-forest-600 text-white' : 'text-stone-600 dark:text-stone-300'
                    }`}
                  >
                    <Monitor className="w-3.5 h-3.5" /> Bureau
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewViewport('mobile')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-lg cursor-pointer ${
                      previewViewport === 'mobile' ? 'bg-forest-600 text-white' : 'text-stone-600 dark:text-stone-300'
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" /> Mobile
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewVerb(null)}
                    className="p-1.5 text-stone-500 hover:text-stone-800 dark:hover:text-stone-100 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 flex justify-center">
                <div className={previewViewport === 'mobile' ? 'w-full max-w-[375px]' : 'w-full'}>
                  <VerbDetailPanel
                    verb={previewVerb}
                    variantMode={previewVariant}
                    onChangeVariantMode={setPreviewVariant}
                    isPreview
                    showCopySnippet
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ========== LIBRARY LIST VIEW ==========
  return (
    <div className="space-y-5">
      <div className="dl-card rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-iris-600 dark:text-iris-400">
              Bibliothèque réutilisable · Stockage sécurisé Firestore (sans modification des règles)
            </p>
            <h2 className="font-display text-2xl font-semibold text-stone-900 dark:text-stone-50">
              Studio de conjugaison ({counts.total} verbes)
            </h2>
            <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-400 mt-0.5">
              {counts.published} publiés · {counts.validated} validés · {counts.draft} brouillons · {counts.firestore} personnalisés en base
            </p>
          </div>
          <button
            type="button"
            onClick={startCreate}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] text-xs sm:text-sm font-semibold text-white bg-terracotta-500 hover:bg-terracotta-600 rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Ajouter un verbe
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-stone-100 dark:border-emerald-950/60">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher par infinitif, traduction ou forme conjuguée…"
              className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm rounded-xl border border-stone-200 dark:border-emerald-950/70 bg-canvas-light dark:bg-canvas-dark text-stone-900 dark:text-stone-100"
            />
          </div>

          <select
            aria-label="Filtrer par statut"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as VerbReviewStatus | 'ALL')}
            className="px-3 py-2 text-xs rounded-xl border border-stone-200 dark:border-emerald-950/70 bg-canvas-light dark:bg-canvas-dark text-stone-800 dark:text-stone-100"
          >
            <option value="ALL">Tous statuts</option>
            <option value="published">Publié</option>
            <option value="validated">Validé (non publié)</option>
            <option value="draft">Brouillon</option>
          </select>

          <select
            aria-label="Filtrer par niveau"
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value as CEFRLevel | 'ALL')}
            className="px-3 py-2 text-xs rounded-xl border border-stone-200 dark:border-emerald-950/70 bg-canvas-light dark:bg-canvas-dark text-stone-800 dark:text-stone-100"
          >
            <option value="ALL">Tous niveaux</option>
            {CEFR_LEVELS.map((lvl) => (
              <option key={lvl} value={lvl}>
                {lvl}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="dl-card rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="bg-canvas-light/70 dark:bg-canvas-dark/50 border-b border-stone-200 dark:border-emerald-950/70 text-xs text-stone-500 dark:text-stone-400">
              <tr>
                <th className="py-3 px-4 font-medium">Verbe</th>
                <th className="py-3 px-4 font-medium">Niveaux</th>
                <th className="py-3 px-4 font-medium">Statut</th>
                <th className="py-3 px-4 font-medium">Source</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 dark:divide-emerald-950/50">
              {filtered.map((verb) => {
                const stMeta = VERB_REVIEW_STATUS_META[verb.reviewStatus];
                return (
                  <tr key={verb.id} className="hover:bg-forest-50/40 dark:hover:bg-elevated-dark/40">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-stone-900 dark:text-stone-50">
                        {formatVerbWithMeaning(verb)}{' '}
                        <span className="font-mono text-[10px] font-normal text-stone-500">
                          [{verb.group}]
                        </span>
                      </p>
                      {verb.secondaryMeanings && verb.secondaryMeanings.length > 0 && (
                        <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate max-w-xs">
                          Nuances : {verb.secondaryMeanings.join(', ')}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-stone-700 dark:text-stone-300">
                      {verb.levels.join(', ')}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 text-[11px] font-medium rounded-md border ${stMeta.toneClass}`}
                      >
                        {stMeta.label}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-stone-500 dark:text-stone-400">
                      {verb.source === 'firestore' ? 'Personnalisé (Firestore)' : 'Référentiel intégré'}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          title="Prévisualiser comme un apprenant"
                          onClick={() => setPreviewVerb(verb)}
                          className="p-2 rounded-lg border border-stone-200 dark:border-emerald-950/70 text-stone-600 dark:text-stone-300 hover:bg-forest-50 dark:hover:bg-elevated-dark cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Copier le tableau pour une leçon"
                          onClick={() => void handleCopySnippet(verb)}
                          className="p-2 rounded-lg border border-stone-200 dark:border-emerald-950/70 text-stone-600 dark:text-stone-300 hover:bg-forest-50 dark:hover:bg-elevated-dark cursor-pointer"
                        >
                          <ClipboardCopy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Modifier"
                          onClick={() => startEdit(verb)}
                          className="p-2 rounded-lg border border-stone-200 dark:border-emerald-950/70 text-forest-700 dark:text-emerald-300 hover:bg-forest-50 dark:hover:bg-elevated-dark cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        {verb.firestoreId && (
                          <button
                            type="button"
                            title="Supprimer la fiche enregistrée"
                            onClick={() => setDeleteTarget(verb)}
                            className="p-2 rounded-lg border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Preview Modal from list view */}
      {previewVerb && (
        <div className="fixed inset-0 z-50 bg-forest-900/75 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-6">
          <div className="w-full max-w-5xl max-h-[92vh] bg-canvas-light dark:bg-canvas-dark rounded-2xl border border-stone-200 dark:border-emerald-950/70 flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-stone-800 dark:text-stone-100">
                Prévisualisation apprenant — {formatVerbWithMeaning(previewVerb)}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewViewport('desktop')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-lg cursor-pointer ${
                    previewViewport === 'desktop' ? 'bg-forest-600 text-white' : 'text-stone-600 dark:text-stone-300'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" /> Bureau
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewViewport('mobile')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-lg cursor-pointer ${
                    previewViewport === 'mobile' ? 'bg-forest-600 text-white' : 'text-stone-600 dark:text-stone-300'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" /> Mobile
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewVerb(null)}
                  className="p-1.5 text-stone-500 hover:text-stone-800 dark:hover:text-stone-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 flex justify-center">
              <div className={previewViewport === 'mobile' ? 'w-full max-w-[375px]' : 'w-full'}>
                <VerbDetailPanel
                  verb={previewVerb}
                  variantMode={previewVariant}
                  onChangeVariantMode={setPreviewVariant}
                  isPreview
                  showCopySnippet
                />
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Supprimer cette fiche enregistrée ?"
        description={`Voulez-vous supprimer « ${deleteTarget?.infinitive || ''} » de Firestore ? S’il s’agit d’un verbe du référentiel intégré, sa version de référence réapparaîtra automatiquement.`}
        confirmLabel="Supprimer"
        cancelLabel="Annuler"
        busy={busy}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
