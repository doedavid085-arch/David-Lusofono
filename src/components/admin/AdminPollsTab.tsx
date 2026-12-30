import React, { useState } from 'react';
import { Trash2, BarChart2 } from 'lucide-react';
import type { Poll, PollVote } from '../../types';
import { adminDeletePoll, adminSavePoll } from '../../lib/communityData';
import { formatDateKey } from '../../lib/videoUtils';

interface AdminPollsTabProps {
  adminUid: string;
  polls: Poll[];
  votes: PollVote[];
  onRefresh: () => Promise<void>;
  notify: (type: 'ok' | 'err', text: string) => void;
}

export const AdminPollsTab: React.FC<AdminPollsTabProps> = ({
  adminUid,
  polls,
  votes,
  onRefresh,
  notify,
}) => {
  const [question, setQuestion] = useState('');
  const [description, setDescription] = useState('');
  const [optionsText, setOptionsText] = useState('');
  const [allowMultiple, setAllowMultiple] = useState(false);
  const [oneResponsePerUser, setOneResponsePerUser] = useState(true);
  const [startDate, setStartDate] = useState(formatDateKey());
  const [endDate, setEndDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return formatDateKey(d);
  });
  const [published, setPublished] = useState(true);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const lines = optionsText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 10);
    if (lines.length < 2) {
      notify('err', 'Saisissez au moins deux propositions (une par ligne).');
      return;
    }
    try {
      await adminSavePoll(adminUid, {
        question,
        description,
        options: lines.map((label, idx) => ({ id: `opt-${idx + 1}`, label })),
        allowMultiple,
        oneResponsePerUser,
        startDate,
        endDate,
        published,
      });
      await onRefresh();
      setQuestion('');
      setDescription('');
      setOptionsText('');
      notify('ok', 'Sondage publié.');
    } catch {
      notify('err', 'Erreur lors de la création du sondage.');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-5 border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24] rounded-xl p-6 space-y-3 h-fit"
      >
        <div className="flex items-center gap-2">
          <BarChart2 className="w-4 h-4 text-[#1B4D89] dark:text-[#60A5FA]" />
          <h3 className="font-display text-xl font-semibold">Nouveau sondage</h3>
        </div>
        <input
          type="text"
          required
          placeholder="Question du sondage"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
        />
        <input
          type="text"
          placeholder="Contexte (optionnel)"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
        />
        <textarea
          rows={4}
          required
          placeholder={'Une proposition par ligne\nEx. Portugais de Lisbonne\nEx. Portugais de São Paulo'}
          value={optionsText}
          onChange={(e) => setOptionsText(e.target.value)}
          className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
        />
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-[11px] text-slate-500">Début</label>
            <input
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>
          <div>
            <label className="text-[11px] text-slate-500">Fin</label>
            <input
              type="date"
              required
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-[#0F151E] border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>
        </div>
        <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={oneResponsePerUser}
              onChange={(e) => setOneResponsePerUser(e.target.checked)}
            />
            Limiter à une réponse par utilisateur
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={allowMultiple}
              onChange={(e) => setAllowMultiple(e.target.checked)}
            />
            Autoriser les choix multiples
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={published}
              onChange={(e) => setPublished(e.target.checked)}
            />
            Publier immédiatement
          </label>
        </div>
        <button
          type="submit"
          className="px-4 py-2 text-sm font-medium text-white bg-[#1B4D89] hover:bg-[#153D6E] rounded-lg cursor-pointer"
        >
          Créer le sondage
        </button>
      </form>

      <div className="lg:col-span-7 space-y-4">
        {polls.length === 0 ? (
          <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24] rounded-xl p-8 text-center text-sm text-slate-500">
            Aucun sondage enregistré.
          </div>
        ) : (
          polls.map((poll) => {
            const pVotes = votes.filter((v) => v.pollId === poll.id);
            const total = pVotes.length;
            return (
              <div
                key={poll.id}
                className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24] rounded-xl p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h4 className="font-display text-lg font-semibold">{poll.question}</h4>
                    <p className="text-xs text-slate-500 font-mono">
                      {poll.startDate} → {poll.endDate} · {total} vote{total > 1 ? 's' : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await adminDeletePoll(poll.id);
                      await onRefresh();
                      notify('ok', 'Sondage supprimé.');
                    }}
                    className="p-1.5 text-slate-500 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <div className="space-y-2">
                  {poll.options.map((opt) => {
                    const count = pVotes.filter((v) => v.optionIds.includes(opt.id)).length;
                    const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                    return (
                      <div key={opt.id} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span>{opt.label}</span>
                          <span className="font-mono tabular-nums text-slate-500">
                            {count} ({pct}%)
                          </span>
                        </div>
                        <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#1B4D89] dark:bg-[#60A5FA]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
