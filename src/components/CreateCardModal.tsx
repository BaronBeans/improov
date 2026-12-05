import React, { useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { TOPICS } from '../data/topics';
import { IdeaCard, TopicId } from '../types';

interface CreateCardModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (
    card: Omit<IdeaCard, 'id' | 'sourceType' | 'createdAt' | 'readTimeSec'>
  ) => void;
}

const CREATABLE_TOPICS = TOPICS.filter(
  (t) => t.id !== 'live-wiki' && t.id !== 'quotes'
);

export const CreateCardModal: React.FC<CreateCardModalProps> = ({
  isOpen,
  onClose,
  onCreate,
}) => {
  const [topic, setTopic] = useState<TopicId>('mental-models');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [takeaway, setTakeaway] = useState('');
  const [author, setAuthor] = useState('');
  const [sourceTitle, setSourceTitle] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    onCreate({
      topic,
      title: title.trim(),
      body: body.trim(),
      takeaway:
        takeaway.trim() ||
        'Revisit this insight whenever you need a quick mental reset.',
      author: author.trim() || 'You',
      sourceTitle: sourceTitle.trim() || 'Personal Note',
    });
    setTitle('');
    setBody('');
    setTakeaway('');
    setAuthor('');
    setSourceTitle('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-slate-200/80 bg-white p-5 pb-safe shadow-2xl dark:border-white/10 dark:bg-[#131824] sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-amber-400" />
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Create Idea Card
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500 dark:bg-white/5 dark:text-slate-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-500 dark:text-slate-400">
              Topic
            </label>
            <div className="flex flex-wrap gap-1.5">
              {CREATABLE_TOPICS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTopic(t.id)}
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold transition ${
                    topic === t.id
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-slate-100 text-slate-600 dark:bg-white/6 dark:text-slate-300'
                  }`}
                >
                  {t.emoji} {t.shortLabel}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-500 dark:text-slate-400">
              Headline *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Consistency Beats Intensity"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-amber-400 dark:border-white/10 dark:bg-white/5 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-500 dark:text-slate-400">
              Core Insight *
            </label>
            <textarea
              required
              rows={3}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Capture the key idea in 2–3 crisp sentences…"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-amber-400 dark:border-white/10 dark:bg-white/5 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-500 dark:text-slate-400">
              Key Takeaway (optional)
            </label>
            <input
              type="text"
              value={takeaway}
              onChange={(e) => setTakeaway(e.target.value)}
              placeholder="One actionable line to remember…"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-amber-400 dark:border-white/10 dark:bg-white/5 dark:text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-500 dark:text-slate-400">
                Author
              </label>
              <input
                type="text"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder="You / Book Author"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-amber-400 dark:border-white/10 dark:bg-white/5 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-500 dark:text-slate-400">
                Source / Book
              </label>
              <input
                type="text"
                value={sourceTitle}
                onChange={(e) => setSourceTitle(e.target.value)}
                placeholder="Personal Note"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-amber-400 dark:border-white/10 dark:bg-white/5 dark:text-white"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full rounded-2xl bg-amber-400 py-3 text-sm font-bold text-slate-950 transition hover:bg-amber-300 active:scale-[0.99]"
          >
            Save to Feed &amp; Stash
          </button>
        </form>
      </div>
    </div>
  );
};
