import React, { useRef, useState } from 'react';
import {
  Bold,
  Heading2,
  Heading3,
  List,
  Table2,
  MessageSquareText,
  Eye,
  PenLine,
  Globe2,
  Info,
  BookOpen,
} from 'lucide-react';
import {
  RichTextBlock,
  LessonStructuredContentView,
} from '../RichContentRenderer';
import { serializeLessonStructuredContent } from '../../lib/courseStudio';

interface RichLessonEditorProps {
  ptText: string;
  frExplanation: string;
  grammarRules: string;
  conjugationTable: string;
  pedagogicalNotes: string;
  ptDifferences: string;
  onChange: (field: 'ptText' | 'frExplanation' | 'grammarRules' | 'conjugationTable' | 'pedagogicalNotes' | 'ptDifferences', value: string) => void;
}

type EditableFieldKey = 'ptText' | 'frExplanation' | 'grammarRules' | 'conjugationTable' | 'pedagogicalNotes' | 'ptDifferences';

export const RichLessonEditor: React.FC<RichLessonEditorProps> = ({
  ptText,
  frExplanation,
  grammarRules,
  conjugationTable,
  pedagogicalNotes,
  ptDifferences,
  onChange,
}) => {
  const [activeField, setActiveField] = useState<EditableFieldKey>('frExplanation');
  const [previewMode, setPreviewMode] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const values: Record<EditableFieldKey, string> = {
    ptText,
    frExplanation,
    grammarRules,
    conjugationTable,
    pedagogicalNotes,
    ptDifferences,
  };

  const fields: {
    key: EditableFieldKey;
    label: string;
    shortLabel: string;
    placeholder: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    {
      key: 'frExplanation',
      label: 'Explication en français',
      shortLabel: 'Français',
      placeholder: 'Expliquez la notion clairement en français...\n\nUtilisez ## pour un titre, **gras** pour mettre un mot en valeur, - pour une liste et > pour un encadré pédagogique.',
      icon: PenLine,
    },
    {
      key: 'ptText',
      label: 'Texte en portugais',
      shortLabel: 'Portugais',
      placeholder: 'Rédigez le texte, dialogue ou énoncé complet en portugais...\n\nAstuce : placez une expression entre « guillemets » pour activer automatiquement la prononciation PT-PT / PT-BR côté apprenant.',
      icon: BookOpen,
    },
    {
      key: 'grammarRules',
      label: 'Règles grammaticales',
      shortLabel: 'Grammaire',
      placeholder: 'Ex. Emploi de SER (identité, caractéristique durable) vs ESTAR (état temporaire, localisation)...',
      icon: PenLine,
    },
    {
      key: 'conjugationTable',
      label: 'Tableau de conjugaison',
      shortLabel: 'Conjugaison',
      placeholder: '| Pronom | Présent | Passé |\n| --- | --- | --- |\n| eu | falo | falei |\n| tu | falas | falaste |\n| ele/ela | fala | falou |',
      icon: Table2,
    },
    {
      key: 'ptDifferences',
      label: 'Différences PT-PT / PT-BR',
      shortLabel: 'PT-PT / BR',
      placeholder: 'Comparez les usages européens et brésiliens...\n\nEx. **PT-PT** : Estou a falar.\n**PT-BR** : Estou falando.',
      icon: Globe2,
    },
    {
      key: 'pedagogicalNotes',
      label: 'Remarques pédagogiques',
      shortLabel: 'Remarques',
      placeholder: '> À retenir : ne confondez pas...\n\nAjoutez vos conseils, pièges fréquents et astuces de mémorisation.',
      icon: Info,
    },
  ];

  const insertSnippet = (snippet: string, wrap?: { before: string; after: string }) => {
    const el = textareaRef.current;
    const current = values[activeField];
    if (!el) {
      onChange(activeField, current ? `${current}\n${snippet}` : snippet);
      return;
    }

    const start = el.selectionStart ?? current.length;
    const end = el.selectionEnd ?? current.length;
    const selected = current.slice(start, end);

    let replacement = snippet;
    if (wrap) {
      replacement = `${wrap.before}${selected || 'texte'}${wrap.after}`;
    }

    const next = current.slice(0, start) + replacement + current.slice(end);
    onChange(activeField, next);

    window.requestAnimationFrame(() => {
      el.focus();
      const cursor = start + replacement.length;
      el.setSelectionRange(cursor, cursor);
    });
  };

  const currentFieldMeta = fields.find((f) => f.key === activeField)!;
  const serializedPreview = serializeLessonStructuredContent({
    ptText,
    frExplanation,
    conjugationTable,
    pedagogicalNotes,
    ptDifferences,
  });

  const combinedChars = serializedPreview.length;
  const grammarChars = grammarRules.length;

  return (
    <div className="rounded-2xl border border-stone-200 dark:border-emerald-950/70 bg-canvas-light dark:bg-canvas-dark p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-stone-800 dark:text-stone-100">
            Éditeur de contenu écrit (bilingue &amp; structuré)
          </p>
          <p className="text-[11px] text-stone-500 dark:text-stone-400">
            {combinedChars.toLocaleString('fr-FR')} / 12 000 car. · Règles : {grammarChars.toLocaleString('fr-FR')} / 6 000
          </p>
        </div>

        <button
          type="button"
          onClick={() => setPreviewMode((v) => !v)}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
            previewMode
              ? 'border-forest-600 bg-forest-600 text-white'
              : 'border-stone-300 dark:border-emerald-900/70 bg-surface-light dark:bg-surface-dark text-stone-700 dark:text-stone-200 hover:bg-forest-50 dark:hover:bg-elevated-dark'
          }`}
        >
          {previewMode ? <PenLine className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
          {previewMode ? 'Retour à l’éditeur' : 'Aperçu'}
        </button>
      </div>

      {/* Section tabs */}
      {!previewMode && (
        <>
          <div className="flex flex-wrap gap-1.5">
            {fields.map((field) => {
              const hasValue = Boolean(values[field.key].trim());
              const isActive = activeField === field.key;
              return (
                <button
                  key={field.key}
                  type="button"
                  onClick={() => setActiveField(field.key)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] text-[11px] font-medium rounded-lg border transition-colors cursor-pointer ${
                    isActive
                      ? 'border-forest-600 bg-forest-600 text-white'
                      : hasValue
                        ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-elevated-dark text-emerald-800 dark:text-emerald-300'
                        : 'border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
                  }`}
                >
                  <span className="hidden sm:inline">{field.label}</span>
                  <span className="sm:hidden">{field.shortLabel}</span>
                  {hasValue && !isActive && <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400" />}
                </button>
              );
            })}
          </div>

          {/* Formatting toolbar */}
          <div className="flex flex-wrap items-center gap-1 p-1.5 rounded-xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark">
            <button
              type="button"
              title="Titre (##)"
              onClick={() => insertSnippet('\n## Titre de la partie\n')}
              className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-medium rounded-lg text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-elevated-dark cursor-pointer"
            >
              <Heading2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Titre</span>
            </button>
            <button
              type="button"
              title="Sous-titre (###)"
              onClick={() => insertSnippet('\n### Sous-titre\n')}
              className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-medium rounded-lg text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-elevated-dark cursor-pointer"
            >
              <Heading3 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sous-titre</span>
            </button>
            <button
              type="button"
              title="Mettre en gras"
              onClick={() => insertSnippet('', { before: '**', after: '**' })}
              className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-medium rounded-lg text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-elevated-dark cursor-pointer"
            >
              <Bold className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Gras</span>
            </button>
            <button
              type="button"
              title="Liste à puces"
              onClick={() => insertSnippet('\n- Premier point\n- Deuxième point\n')}
              className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-medium rounded-lg text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-elevated-dark cursor-pointer"
            >
              <List className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Liste</span>
            </button>
            <button
              type="button"
              title="Tableau de conjugaison"
              onClick={() =>
                insertSnippet(
                  '\n| Pronom | Présent | Passé |\n| --- | --- | --- |\n| eu | sou | fui |\n| tu | és | foste |\n| ele/ela | é | foi |\n| nós | somos | fomos |\n| eles/elas | são | foram |\n',
                )
              }
              className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-medium rounded-lg text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-elevated-dark cursor-pointer"
            >
              <Table2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Tableau</span>
            </button>
            <button
              type="button"
              title="Encadré pédagogique"
              onClick={() => insertSnippet('\n> À retenir : point essentiel de la leçon.\n')}
              className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-medium rounded-lg text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-elevated-dark cursor-pointer"
            >
              <MessageSquareText className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Encadré</span>
            </button>
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold text-forest-700 dark:text-emerald-300">
              {currentFieldMeta.label}
            </label>
            <textarea
              ref={textareaRef}
              rows={activeField === 'conjugationTable' ? 7 : 6}
              value={values[activeField]}
              onChange={(e) => onChange(activeField, e.target.value)}
              placeholder={currentFieldMeta.placeholder}
              className={`w-full px-3.5 py-2.5 text-sm bg-surface-light dark:bg-surface-dark border border-stone-300 dark:border-emerald-900/60 rounded-xl leading-relaxed ${
                activeField === 'conjugationTable' ? 'font-mono text-xs' : ''
              }`}
            />
          </div>
        </>
      )}

      {previewMode && (
        <div className="rounded-xl border border-stone-200 dark:border-emerald-950/70 bg-surface-light dark:bg-surface-dark p-4 sm:p-5 space-y-5 max-h-[460px] overflow-y-auto">
          {serializedPreview.trim() ? (
            <LessonStructuredContentView explanation={serializedPreview} />
          ) : (
            <p className="text-xs text-stone-500">Aucun contenu écrit rédigé pour le moment.</p>
          )}
          {grammarRules.trim() && (
            <div className="pt-4 border-t border-stone-200 dark:border-emerald-950/70 space-y-2">
              <p className="text-xs font-semibold text-iris-600 dark:text-iris-400">
                Onglet Grammaire (aperçu)
              </p>
              <RichTextBlock content={grammarRules} />
            </div>
          )}
        </div>
      )}
    </div>
  );
};
