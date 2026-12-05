import React, { useState } from 'react';
import { Check, FolderPlus, X } from 'lucide-react';
import { IdeaCard, StashCollection } from '../types';

interface CollectionPickerModalProps {
  card: IdeaCard | null;
  collections: StashCollection[];
  onClose: () => void;
  onToggleInCollection: (ideaId: string, collectionId: string) => void;
  onCreateCollection: (name: string, emoji: string) => StashCollection | null;
}

export const CollectionPickerModal: React.FC<CollectionPickerModalProps> = ({
  card,
  collections,
  onClose,
  onToggleInCollection,
  onCreateCollection,
}) => {
  const [newName, setNewName] = useState('');

  if (!card) return null;

  const handleQuickCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const created = onCreateCollection(newName.trim(), '💡');
    if (created) {
      onToggleInCollection(card.id, created.id);
      setNewName('');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-t-3xl border border-slate-200/80 bg-white p-5 pb-safe shadow-2xl dark:border-white/10 dark:bg-[#131824] sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Save to Stash
            </h2>
            <p className="line-clamp-1 text-xs text-slate-500 dark:text-slate-400">
              {card.title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500 dark:bg-white/5 dark:text-slate-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 max-h-60 space-y-2 overflow-y-auto">
          {collections.map((col) => {
            const included = col.ideaIds.includes(card.id);
            return (
              <button
                key={col.id}
                type="button"
                onClick={() => onToggleInCollection(card.id, col.id)}
                className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left transition ${
                  included
                    ? 'border-amber-400/50 bg-amber-400/10'
                    : 'border-slate-200/80 bg-slate-50/70 dark:border-white/10 dark:bg-white/5'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span className="text-lg">{col.emoji}</span>
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      {col.name}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {col.ideaIds.length} saved
                    </div>
                  </div>
                </div>
                <div
                  className={`flex h-6 w-6 items-center justify-center rounded-full border transition ${
                    included
                      ? 'border-amber-400 bg-amber-400 text-slate-950'
                      : 'border-slate-300 dark:border-white/20'
                  }`}
                >
                  {included && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                </div>
              </button>
            );
          })}
        </div>

        <form onSubmit={handleQuickCreate} className="mt-4 flex gap-2">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="New collection name…"
            className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-amber-400 dark:border-white/10 dark:bg-white/5 dark:text-white"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-300"
          >
            <FolderPlus className="h-3.5 w-3.5" />
            Create
          </button>
        </form>
      </div>
    </div>
  );
};
