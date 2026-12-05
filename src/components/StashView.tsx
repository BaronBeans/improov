import React, { useState } from 'react';
import { ArrowUpRight, Bookmark, FolderPlus, Plus, Trash2 } from 'lucide-react';
import { TOPIC_MAP } from '../data/topics';
import { IdeaCard, StashCollection } from '../types';

interface StashViewProps {
  collections: StashCollection[];
  customCards: IdeaCard[];
  allKnownCardsMap: Map<string, IdeaCard>;
  onCreateCollection: (name: string, emoji: string) => void;
  onDeleteCollection: (collectionId: string) => void;
  onRemoveFromCollection: (ideaId: string, collectionId: string) => void;
  onDeleteCustomCard: (cardId: string) => void;
  onOpenCardInFeed: (cardId: string) => void;
  onOpenCreateModal: () => void;
}

const EMOJI_CHOICES = ['🔖', '☀️', '🧠', '⚡', '🌱', '📚', '💡', '🎯', '🌌', '🧘'];

export const StashView: React.FC<StashViewProps> = ({
  collections,
  customCards,
  allKnownCardsMap,
  onCreateCollection,
  onDeleteCollection,
  onRemoveFromCollection,
  onDeleteCustomCard,
  onOpenCardInFeed,
  onOpenCreateModal,
}) => {
  const [activeCollectionId, setActiveCollectionId] = useState<string>(
    collections[0]?.id || 'custom'
  );
  const [showNewColForm, setShowNewColForm] = useState(false);
  const [newColName, setNewColName] = useState('');
  const [newColEmoji, setNewColEmoji] = useState('💡');

  const isCustomTab = activeCollectionId === '__custom__';
  const activeCollection = collections.find((c) => c.id === activeCollectionId) || collections[0];

  const displayedCards: IdeaCard[] = isCustomTab
    ? customCards
    : (activeCollection?.ideaIds || [])
        .map((id) => allKnownCardsMap.get(id))
        .filter((c): c is IdeaCard => Boolean(c));

  const handleCreateCol = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newColName.trim()) return;
    onCreateCollection(newColName, newColEmoji);
    setNewColName('');
    setShowNewColForm(false);
  };

  return (
    <div className="no-scrollbar h-full overflow-y-auto px-4 pt-safe pb-24 sm:px-6">
      <div className="flex items-center justify-between pt-3 pb-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Your Stash
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Your personal commonplace book—saved locally, yours forever
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowNewColForm((v) => !v)}
          className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-amber-400 dark:border-white/10 dark:bg-[#131824] dark:text-slate-200"
        >
          <FolderPlus className="h-3.5 w-3.5" />
          New Stash
        </button>
      </div>

      {/* Create New Collection Inline Form */}
      {showNewColForm && (
        <form
          onSubmit={handleCreateCol}
          className="mb-4 rounded-2xl border border-amber-400/30 bg-white p-4 shadow-sm dark:bg-[#131824]"
        >
          <p className="text-xs font-bold uppercase tracking-wider text-amber-500">
            Create Collection
          </p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {EMOJI_CHOICES.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => setNewColEmoji(em)}
                className={`flex h-8 w-8 items-center justify-center rounded-xl text-base transition ${
                  newColEmoji === em
                    ? 'bg-amber-400/25 ring-2 ring-amber-400'
                    : 'bg-slate-100 dark:bg-white/5'
                }`}
              >
                {em}
              </button>
            ))}
          </div>
          <div className="mt-3 flex gap-2">
            <input
              type="text"
              value={newColName}
              onChange={(e) => setNewColName(e.target.value)}
              placeholder="e.g. Leadership, Calm Mind…"
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-amber-400 dark:border-white/10 dark:bg-white/5 dark:text-white"
            />
            <button
              type="submit"
              className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-300"
            >
              Add
            </button>
          </div>
        </form>
      )}

      {/* Horizontal Collection Pills */}
      <div className="no-scrollbar mb-4 flex gap-2 overflow-x-auto pb-1">
        {collections.map((col) => {
          const active = !isCustomTab && activeCollection?.id === col.id;
          return (
            <button
              key={col.id}
              type="button"
              onClick={() => setActiveCollectionId(col.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition ${
                active
                  ? 'bg-slate-900 text-white dark:bg-amber-400 dark:text-slate-950'
                  : 'border border-slate-200/80 bg-white text-slate-600 dark:border-white/10 dark:bg-[#131824] dark:text-slate-300'
              }`}
            >
              <span>{col.emoji}</span>
              <span>{col.name}</span>
              <span className="opacity-65">({col.ideaIds.length})</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setActiveCollectionId('__custom__')}
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition ${
            isCustomTab
              ? 'bg-slate-900 text-white dark:bg-amber-400 dark:text-slate-950'
              : 'border border-slate-200/80 bg-white text-slate-600 dark:border-white/10 dark:bg-[#131824] dark:text-slate-300'
          }`}
        >
          <span>✍️</span>
          <span>My Cards</span>
          <span className="opacity-65">({customCards.length})</span>
        </button>
      </div>

      {/* Collection Header Actions */}
      {!isCustomTab && activeCollection && collections.length > 1 && (
        <div className="mb-3 flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {displayedCards.length} saved idea{displayedCards.length === 1 ? '' : 's'}
          </span>
          {activeCollection.id !== 'col-favorites' && (
            <button
              type="button"
              onClick={() => {
                onDeleteCollection(activeCollection.id);
                setActiveCollectionId(collections[0].id);
              }}
              className="inline-flex items-center gap-1 text-xs font-medium text-rose-500 hover:underline"
            >
              <Trash2 className="h-3 w-3" />
              Delete collection
            </button>
          )}
        </div>
      )}

      {/* Cards List */}
      {displayedCards.length === 0 ? (
        <div className="mt-6 flex flex-col items-center rounded-3xl border border-dashed border-slate-300/80 bg-white/50 px-6 py-12 text-center dark:border-white/15 dark:bg-[#131824]/50">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-400/15 text-amber-500">
            <Bookmark className="h-6 w-6" />
          </div>
          <h3 className="mt-3 font-display text-lg font-semibold text-slate-900 dark:text-white">
            {isCustomTab ? 'No custom cards yet' : 'This stash is empty'}
          </h3>
          <p className="mt-1 max-w-xs text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            {isCustomTab
              ? 'Capture your own book notes, quotes, or mental models and mix them into your daily scroll.'
              : 'Tap the Stash button on any card in your feed to build your personal knowledge library.'}
          </p>
          {isCustomTab && (
            <button
              type="button"
              onClick={onOpenCreateModal}
              className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-300"
            >
              <Plus className="h-3.5 w-3.5" />
              Create Your First Card
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {displayedCards.map((card) => {
            const topic = TOPIC_MAP[card.topic];
            return (
              <div
                key={card.id}
                className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-[#131824]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                      {topic?.emoji} {topic?.shortLabel}
                    </span>
                    <h3 className="mt-1 font-display text-base font-semibold text-slate-900 dark:text-white">
                      {card.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {card.takeaway}
                    </p>
                    <p className="mt-2 text-[11px] text-slate-400">
                      {card.author}
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 dark:border-white/5">
                  <button
                    type="button"
                    onClick={() => onOpenCardInFeed(card.id)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 hover:underline dark:text-amber-400"
                  >
                    Open in Feed
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>

                  {isCustomTab ? (
                    <button
                      type="button"
                      onClick={() => onDeleteCustomCard(card.id)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-rose-500 hover:underline"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  ) : (
                    activeCollection && (
                      <button
                        type="button"
                        onClick={() => onRemoveFromCollection(card.id, activeCollection.id)}
                        className="text-xs font-medium text-slate-400 hover:text-rose-500"
                      >
                        Remove
                      </button>
                    )
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
