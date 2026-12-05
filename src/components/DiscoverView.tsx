import React, { useMemo, useState } from 'react';
import { ArrowRight, Plus, Search, Sparkles, X } from 'lucide-react';
import { TOPICS, TOPIC_MAP } from '../data/topics';
import { IdeaCard, TopicId } from '../types';

interface DiscoverViewProps {
  allCards: IdeaCard[];
  onSelectTopic: (topicId: TopicId) => void;
  onOpenCardInFeed: (cardId: string) => void;
  onOpenCreateModal: () => void;
  onFetchLivePack: () => void;
  isFetchingLive: boolean;
}

export const DiscoverView: React.FC<DiscoverViewProps> = ({
  allCards,
  onSelectTopic,
  onOpenCardInFeed,
  onOpenCreateModal,
  onFetchLivePack,
  isFetchingLive,
}) => {
  const [query, setQuery] = useState('');

  const filteredCards = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return allCards.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.body.toLowerCase().includes(q) ||
        c.takeaway.toLowerCase().includes(q) ||
        c.author.toLowerCase().includes(q)
    );
  }, [query, allCards]);

  const countsByTopic = useMemo(() => {
    const map: Partial<Record<TopicId, number>> = {};
    for (const c of allCards) {
      map[c.topic] = (map[c.topic] || 0) + 1;
    }
    return map;
  }, [allCards]);

  return (
    <div className="no-scrollbar h-full overflow-y-auto px-4 pt-safe pb-24 sm:px-6">
      <div className="pt-3 pb-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              Discover
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Curated mental models, philosophy, science &amp; live Wikipedia
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenCreateModal}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-amber-400 px-3.5 py-2 text-xs font-bold text-slate-950 shadow-sm transition hover:bg-amber-300 active:scale-95"
          >
            <Plus className="h-3.5 w-3.5" />
            New Card
          </button>
        </div>

        {/* Search Input */}
        <div className="relative mt-4">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search ideas, thinkers, or models…"
            className="w-full rounded-2xl border border-slate-200/90 bg-white py-2.5 pr-9 pl-10 text-sm text-slate-900 placeholder-slate-400 outline-none transition focus:border-amber-400 dark:border-white/10 dark:bg-[#131824] dark:text-slate-100"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Search Results */}
      {query.trim() ? (
        <div className="space-y-2.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            {filteredCards.length} result{filteredCards.length === 1 ? '' : 's'}
          </p>
          {filteredCards.length === 0 ? (
            <div className="rounded-2xl border border-slate-200/70 bg-white/70 p-6 text-center dark:border-white/10 dark:bg-[#131824]/70">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No cards matched “{query}”. Try another keyword or create your own card!
              </p>
            </div>
          ) : (
            filteredCards.map((card) => {
              const topic = TOPIC_MAP[card.topic];
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => onOpenCardInFeed(card.id)}
                  className="flex w-full items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 text-left transition hover:border-amber-400/50 active:scale-[0.99] dark:border-white/10 dark:bg-[#131824]"
                >
                  <div className="min-w-0">
                    <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                      {topic?.emoji} {topic?.label}
                    </span>
                    <h3 className="mt-1 font-display text-base font-semibold text-slate-900 dark:text-white">
                      {card.title}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                      {card.body}
                    </p>
                  </div>
                  <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-slate-400" />
                </button>
              );
            })
          )}
        </div>
      ) : (
        <>
          {/* Live Discovery Banner */}
          <div className="mb-5 overflow-hidden rounded-3xl border border-amber-400/30 bg-gradient-to-br from-amber-500/15 via-orange-500/10 to-violet-500/15 p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  100% Free Live Stream
                </div>
                <h2 className="mt-1 font-display text-lg font-bold text-slate-900 dark:text-white">
                  Pull Fresh Wikipedia &amp; Quote Cards
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  Instantly mix brand-new educational discoveries into your vertical feed—no account or subscription needed.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onFetchLivePack}
              disabled={isFetchingLive}
              className="mt-3 inline-flex items-center gap-2 rounded-full bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 active:scale-95 disabled:opacity-60 dark:bg-white dark:text-slate-950"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {isFetchingLive ? 'Pulling fresh cards…' : 'Load 3 Fresh Live Ideas'}
            </button>
          </div>

          {/* Topics Grid */}
          <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
            Browse Topics
          </h2>
          <div className="grid grid-cols-2 gap-3">
            {TOPICS.map((topic) => {
              const count = countsByTopic[topic.id] || 0;
              return (
                <button
                  key={topic.id}
                  type="button"
                  onClick={() => onSelectTopic(topic.id)}
                  className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-3.5 text-left transition hover:border-amber-400/50 active:scale-[0.98] dark:border-white/10 dark:bg-[#131824]"
                >
                  <div
                    className="pointer-events-none absolute -top-8 -right-8 h-20 w-20 rounded-full blur-2xl opacity-50 transition group-hover:opacity-80"
                    style={{ background: topic.glowColor }}
                  />
                  <div className="flex items-center justify-between">
                    <span className="text-2xl">{topic.emoji}</span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500 dark:bg-white/6 dark:text-slate-400">
                      {count > 0 ? `${count} ${count === 1 ? 'card' : 'cards'}` : 'Live'}
                    </span>
                  </div>
                  <div className="mt-3">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      {topic.shortLabel}
                    </h3>
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                      {topic.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};
