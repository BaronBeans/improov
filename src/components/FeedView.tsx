import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Flame, Loader2, RefreshCw, WifiOff, X } from 'lucide-react';
import { TOPIC_MAP } from '../data/topics';
import { IdeaCard, TopicId } from '../types';
import { IdeaCardSlide } from './IdeaCardSlide';

interface FeedViewProps {
  cards: IdeaCard[];
  activeTopicFilter: TopicId | null;
  onClearTopicFilter: () => void;
  likedIdSet: Set<string>;
  savedIdeaIdSet: Set<string>;
  readTodayCount: number;
  dailyGoal: number;
  streakDays: number;
  isLoadingMore: boolean;
  isOffline: boolean;
  onToggleLike: (id: string) => void;
  onQuickSave: (id: string) => void;
  onOpenStashPicker: (card: IdeaCard) => void;
  onShare: (card: IdeaCard) => void;
  onCardViewed: (id: string) => void;
  onNeedMoreCards: () => void;
  onShuffleFeed: () => void;
  onMarkFlashbackReviewed?: (id: string) => void;
  initialFocusCardId?: string | null;
  onClearInitialFocus?: () => void;
}

export const FeedView: React.FC<FeedViewProps> = ({
  cards,
  activeTopicFilter,
  onClearTopicFilter,
  likedIdSet,
  savedIdeaIdSet,
  readTodayCount,
  dailyGoal,
  streakDays,
  isLoadingMore,
  isOffline,
  onToggleLike,
  onQuickSave,
  onOpenStashPicker,
  onShare,
  onCardViewed,
  onNeedMoreCards,
  onShuffleFeed,
  onMarkFlashbackReviewed,
  initialFocusCardId,
  onClearInitialFocus,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const viewTimerRef = useRef<number | null>(null);

  // Scroll to a specific card if user tapped one from Discover or Stash
  useEffect(() => {
    if (!initialFocusCardId || !containerRef.current) return;
    const idx = cards.findIndex((c) => c.id === initialFocusCardId);
    if (idx >= 0) {
      const targetEl = containerRef.current.children[idx] as HTMLElement | undefined;
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'instant' as ScrollBehavior });
        setActiveIndex(idx);
      }
    }
    onClearInitialFocus?.();
  }, [initialFocusCardId, cards, onClearInitialFocus]);

  // Observe visible card to track daily progress + trigger infinite loading
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.65) {
            const cardId = (entry.target as HTMLElement).dataset.cardId;
            if (!cardId) continue;
            const idx = cards.findIndex((c) => c.id === cardId);
            if (idx !== -1) {
              setActiveIndex(idx);
              if (viewTimerRef.current) window.clearTimeout(viewTimerRef.current);
              viewTimerRef.current = window.setTimeout(() => {
                onCardViewed(cardId);
              }, 900);

              if (idx >= cards.length - 3) {
                onNeedMoreCards();
              }
            }
          }
        }
      },
      { root: container, threshold: 0.65 }
    );

    Array.from(container.children).forEach((child) => observer.observe(child));

    return () => {
      observer.disconnect();
      if (viewTimerRef.current) window.clearTimeout(viewTimerRef.current);
    };
  }, [cards, onCardViewed, onNeedMoreCards]);

  const scrollToIndex = useCallback((idx: number) => {
    const container = containerRef.current;
    if (!container) return;
    const clamped = Math.max(0, Math.min(idx, container.children.length - 1));
    const el = container.children[clamped] as HTMLElement | undefined;
    el?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  // Keyboard navigation for desktop users
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === 'ArrowDown' || e.key === 'j') {
        e.preventDefault();
        scrollToIndex(activeIndex + 1);
      } else if (e.key === 'ArrowUp' || e.key === 'k') {
        e.preventDefault();
        scrollToIndex(activeIndex - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, scrollToIndex]);

  const goalReached = readTodayCount >= dailyGoal;

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden">
      {/* Floating Top Bar */}
      <header className="pt-safe pointer-events-none absolute top-0 right-0 left-0 z-20 flex items-center justify-between px-4 pb-2 sm:px-6">
        <div className="pointer-events-auto flex items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white/80 px-3 py-1.5 shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-[#131824]/80">
            <span className="h-2 w-2 rounded-full bg-amber-400" />
            <span className="font-display text-sm font-bold tracking-tight text-slate-900 dark:text-white">
              improov
            </span>
          </div>

          {activeTopicFilter && (
            <button
              type="button"
              onClick={onClearTopicFilter}
              className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-1.5 text-xs font-semibold text-amber-700 backdrop-blur-md transition hover:bg-amber-500/30 dark:text-amber-300"
            >
              <span>{TOPIC_MAP[activeTopicFilter]?.emoji}</span>
              <span>{TOPIC_MAP[activeTopicFilter]?.shortLabel}</span>
              <X className="h-3 w-3" />
            </button>
          )}

          {isOffline && (
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-800/80 px-2.5 py-1.5 text-[11px] font-medium text-slate-300 backdrop-blur-md">
              <WifiOff className="h-3 w-3" />
              Offline
            </span>
          )}
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          {/* Daily Goal & Streak Pill */}
          <div
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold shadow-sm backdrop-blur-md transition ${
              goalReached
                ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                : 'border-slate-200/80 bg-white/80 text-slate-700 dark:border-white/10 dark:bg-[#131824]/80 dark:text-slate-200'
            }`}
            title="Daily learning goal & streak"
          >
            <Flame
              className={`h-3.5 w-3.5 ${
                streakDays > 0 ? 'fill-amber-400 text-amber-500' : 'text-slate-400'
              }`}
            />
            <span>
              {Math.min(readTodayCount, dailyGoal)}/{dailyGoal}
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              onShuffleFeed();
              scrollToIndex(0);
            }}
            aria-label="Shuffle feed"
            title="Fresh mix"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200/80 bg-white/80 text-slate-600 shadow-sm backdrop-blur-md transition hover:text-amber-500 active:scale-95 dark:border-white/10 dark:bg-[#131824]/80 dark:text-slate-300"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoadingMore ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </header>

      {/* Vertical Snap-Scroll Feed */}
      <div
        ref={containerRef}
        className="snap-feed no-scrollbar h-full w-full overflow-y-scroll"
      >
        {cards.map((card, idx) => (
          <IdeaCardSlide
            key={card.id}
            card={card}
            index={idx}
            isFirstCard={idx === 0}
            isLiked={likedIdSet.has(card.id)}
            isSaved={savedIdeaIdSet.has(card.id)}
            onToggleLike={() => onToggleLike(card.id)}
            onQuickSave={() => onQuickSave(card.id)}
            onOpenStashPicker={() => onOpenStashPicker(card)}
            onShare={() => onShare(card)}
            onNextCard={() => {
              if (idx >= cards.length - 2) onNeedMoreCards();
              scrollToIndex(idx + 1);
            }}
            onMarkFlashbackReviewed={() => onMarkFlashbackReviewed?.(card.id)}
          />
        ))}

        {isLoadingMore && (
          <div className="snap-card flex h-full w-full items-center justify-center">
            <div className="flex flex-col items-center gap-3 text-slate-500 dark:text-slate-400">
              <Loader2 className="h-6 w-6 animate-spin text-amber-400" />
              <p className="text-sm font-medium">Fetching fresh knowledge…</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
