import React from 'react';
import { BookOpen, Globe2, Info, Table2 } from 'lucide-react';
import { parseLessonStructuredContent } from '../lib/courseStudio';

/**
 * Safely renders inline **bold** segments without using dangerouslySetInnerHTML.
 */
function renderInlineBold(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={i} className="font-semibold text-stone-900 dark:text-stone-50">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}

/**
 * Safe rich text block renderer supporting:
 * - `## Title`
 * - `### Subtitle`
 * - `- bullet` / `* bullet`
 * - `> callout box`
 * - `| col1 | col2 |` tables (conjugation tables)
 * - `**bold**` inline emphasis
 */
export const RichTextBlock: React.FC<{ content: string; className?: string }> = ({
  content,
  className = '',
}) => {
  const trimmed = (content || '').trim();
  if (!trimmed) return null;

  const lines = trimmed.split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i].trimEnd();
    const stripped = line.trim();

    if (!stripped) {
      i += 1;
      continue;
    }

    // Markdown pipe table (e.g. conjugation tables)
    if (stripped.startsWith('|') && stripped.endsWith('|')) {
      const tableLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('|') && lines[i].trim().endsWith('|')) {
        tableLines.push(lines[i].trim());
        i += 1;
      }
      const rows = tableLines
        .filter((l) => !/^\|[\s:|-]+\|$/.test(l))
        .map((l) =>
          l
            .slice(1, -1)
            .split('|')
            .map((cell) => cell.trim()),
        );
      if (rows.length > 0) {
        const [header, ...body] = rows;
        blocks.push(
          <div
            key={`tbl-${i}`}
            className="overflow-x-auto rounded-xl border border-stone-200 dark:border-emerald-950/70 bg-canvas-light dark:bg-canvas-dark my-3"
          >
            <table className="w-full min-w-[360px] text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="bg-forest-50 dark:bg-elevated-dark border-b border-stone-200 dark:border-emerald-950/70">
                  {header.map((cell, ci) => (
                    <th
                      key={ci}
                      className="px-3.5 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-forest-700 dark:text-emerald-300"
                    >
                      {renderInlineBold(cell)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200/80 dark:divide-emerald-950/60">
                {body.map((row, ri) => (
                  <tr key={ri}>
                    {row.map((cell, ci) => (
                      <td
                        key={ci}
                        className={`px-3.5 py-2.5 text-stone-800 dark:text-stone-200 ${
                          ci === 0 ? 'font-medium text-stone-900 dark:text-stone-50' : ''
                        }`}
                      >
                        {renderInlineBold(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>,
        );
      }
      continue;
    }

    // Bullet list
    if (/^[-•*]\s+/.test(stripped)) {
      const items: string[] = [];
      while (i < lines.length && /^[-•*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-•*]\s+/, ''));
        i += 1;
      }
      blocks.push(
        <ul key={`ul-${i}`} className="list-disc pl-5 space-y-1.5 text-stone-700 dark:text-stone-200">
          {items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInlineBold(item)}
            </li>
          ))}
        </ul>,
      );
      continue;
    }

    // Pedagogical callout box (`> ...`)
    if (stripped.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push(
        <div
          key={`qt-${i}`}
          className="rounded-xl border-l-4 border-terracotta-500 bg-terracotta-50/70 dark:bg-terracotta-600/15 px-4 py-3 text-sm text-stone-800 dark:text-stone-100 leading-relaxed space-y-1"
        >
          {quoteLines.map((ql, idx) => (
            <p key={idx}>{renderInlineBold(ql)}</p>
          ))}
        </div>,
      );
      continue;
    }

    // Heading 2
    if (stripped.startsWith('## ')) {
      blocks.push(
        <h3
          key={`h2-${i}`}
          className="font-display text-xl font-semibold text-stone-900 dark:text-stone-50 pt-2"
        >
          {renderInlineBold(stripped.slice(3))}
        </h3>,
      );
      i += 1;
      continue;
    }

    // Heading 3
    if (stripped.startsWith('### ')) {
      blocks.push(
        <h4
          key={`h3-${i}`}
          className="text-sm sm:text-base font-semibold text-forest-700 dark:text-emerald-300 pt-1.5"
        >
          {renderInlineBold(stripped.slice(4))}
        </h4>,
      );
      i += 1;
      continue;
    }

    // Regular paragraph
    blocks.push(
      <p key={`p-${i}`} className="text-[15px] sm:text-base text-stone-700 dark:text-stone-200 leading-[1.75]">
        {renderInlineBold(stripped)}
      </p>,
    );
    i += 1;
  }

  return <div className={`space-y-3 ${className}`}>{blocks}</div>;
};

/**
 * Displays a lesson's written content (structured bilingual V2 or legacy plain text).
 */
export const LessonStructuredContentView: React.FC<{ explanation: string }> = ({ explanation }) => {
  const parsed = parseLessonStructuredContent(explanation);

  if (!parsed.isStructured) {
    return <RichTextBlock content={parsed.frExplanation} />;
  }

  return (
    <div className="space-y-6">
      {parsed.objectives && (
        <section className="rounded-2xl border border-forest-200 dark:border-emerald-900/70 bg-forest-50/70 dark:bg-elevated-dark p-4 sm:p-5 space-y-2">
          <p className="text-xs font-semibold text-forest-700 dark:text-emerald-300">
            Objectifs pédagogiques de la leçon
          </p>
          <RichTextBlock content={parsed.objectives} />
        </section>
      )}

      {parsed.categoryNotes && (
        <section className="rounded-2xl border border-iris-200 dark:border-iris-400/30 bg-iris-50/50 dark:bg-iris-600/10 p-4 sm:p-5 space-y-2">
          <p className="text-xs font-semibold text-iris-700 dark:text-iris-300">
            Repères spécifiques à la catégorie
          </p>
          <RichTextBlock content={parsed.categoryNotes} />
        </section>
      )}

      {parsed.ptText && (
        <section className="rounded-2xl border border-forest-200 dark:border-emerald-900/70 bg-forest-50/60 dark:bg-elevated-dark p-5 sm:p-6 space-y-2.5">
          <p className="text-xs font-semibold text-forest-700 dark:text-emerald-300 flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5" />
            Texte en portugais
          </p>
          <RichTextBlock content={parsed.ptText} />
        </section>
      )}

      {parsed.frExplanation && (
        <section className="space-y-2.5">
          <p className="text-xs font-semibold text-stone-600 dark:text-stone-300">
            Explication en français
          </p>
          <RichTextBlock content={parsed.frExplanation} />
        </section>
      )}

      {parsed.conjugationTable && (
        <section className="space-y-2.5">
          <p className="text-xs font-semibold text-iris-600 dark:text-iris-400 flex items-center gap-1.5">
            <Table2 className="w-3.5 h-3.5" />
            Tableau de conjugaison / structure
          </p>
          <RichTextBlock content={parsed.conjugationTable} />
        </section>
      )}

      {parsed.ptDifferences && (
        <section className="rounded-2xl border border-iris-200 dark:border-iris-400/30 bg-iris-50/60 dark:bg-iris-600/10 p-5 space-y-2.5">
          <p className="text-xs font-semibold text-iris-700 dark:text-iris-300 flex items-center gap-1.5">
            <Globe2 className="w-3.5 h-3.5" />
            Différences PT-PT (Portugal) / PT-BR (Brésil)
          </p>
          <RichTextBlock content={parsed.ptDifferences} />
        </section>
      )}

      {parsed.pedagogicalNotes && (
        <section className="rounded-2xl border border-terracotta-200 dark:border-terracotta-500/30 bg-terracotta-50/60 dark:bg-terracotta-600/10 p-5 space-y-2.5">
          <p className="text-xs font-semibold text-terracotta-700 dark:text-terracotta-300 flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5" />
            Remarques pédagogiques
          </p>
          <RichTextBlock content={parsed.pedagogicalNotes} />
        </section>
      )}
    </div>
  );
};
