import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CalendarClock, Loader2, RefreshCw, WifiOff } from 'lucide-react';
import { IdeaCard } from '../types';
import { IdeaCardSlide } from './IdeaCardSlide';

interface OnThisDayViewProps {
  cards: IdeaCard[];
  isLoading: boolean;
  isOffline: boolean;
  likedIdSet: Set<string>;
  savedIdeaIdSet: Set<string>;
  onToggleLike: (id: string) => void;
  onQuickSave: (id: string) => void;
  onOpenStashPicker: (card: IdeaCard) => void;
  onShare: (card: IdeaCard) => void;
  onCardViewed: (id: string) => void;
  onReload: () => void;
}

export const OnThisDayView: React.FC<OnThisDayViewProps> = ({
  cards,
  isLoading,
  isOffline,
  likedIdSet,
  savedIdeaIdSet,
  onToggleLike,
  onQuickSave,
  onOpenStashPicker,
  onShare,
  onCardViewed,
  onReload,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const viewTimerRef = useRef<number | null>(null);

  const todayLabel = new Date().toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container || cards.length === 0) return;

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
  }, [cards, onCardViewed]);

  const scrollToIndex = useCallback((idx: number) => {
    const container = containerRef.current;
    if (!container) return;
    const clamped = Math.max(0, Math.min(idx, container.children.length - 1));
    const el = container.children[clamped] as HTMLElement | undefined;
    el?.scrollIntoView({ behavior: 'smooth' });
  }, []);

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

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden">
      {/* Floating Header */}
      <header className="pt-safe pointer-events-none absolute top-0 right-0 left-0 z-20 flex items-center justify-between px-4 pb-2 sm:px-6">
        <div className="pointer-events-auto flex items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-full border border-yellow-400/35 bg-white/85 px-3 py-1.5 shadow-sm backdrop-blur-md dark:bg-[#131824]/85">
            <CalendarClock className="h-3.5 w-3.5 text-amber-500 dark:text-amber-400" />
            <span className="font-display text-sm font-bold tracking-tight text-slate-900 dark:text-white">
              On This Day
            </span>
            <span className="text-xs font-semibold text-amber-600 dark:text-amber-300">
              · {todayLabel}
            </span>
          </div>

          {isOffline && (
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-800/80 px-2.5 py-1.5 text-[11px] font-medium text-slate-300 backdrop-blur-md">
              <WifiOff className="h-3 w-3" />
              Offline
            </span>
          )}
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          {cards.length > 0 && (
            <span className="rounded-full border border-slate-200/80 bg-white/80 px-2.5 py-1 text-xs font-semibold text-slate-600 shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-[#131824]/80 dark:text-slate-300">
              {activeIndex + 1} / {cards.length}
            </span>
          )}

          <button
            type="button"
            onClick={() => {
              onReload();
              scrollToIndex(0);
            }}
            aria-label="Refresh On This Day"
            title="Refresh"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200/80 bg-white/80 text-slate-600 shadow-sm backdrop-blur-md transition hover:text-amber-500 active:scale-95 dark:border-white/10 dark:bg-[#131824]/80 dark:text-slate-300"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </header>

      {/* Body States */}
      {isLoading && cards.length === 0 ? (
        <div className="flex h-full w-full flex-col items-center justify-center gap-3 px-6 text-center text-slate-500 dark:text-slate-400">
          <Loader2 className="h-7 w-7 animate-spin text-amber-400" />
          <p className="text-sm font-medium">
            Loading historical moments for {todayLabel}…
          </p>
        </div>
      ) : cards.length === 0 ? (
        <div className="flex h-full w-full flex-col items-center justify-center gap-3 px-6 text-center">
          <CalendarClock className="h-10 w-10 text-amber-400/70" />
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Couldn’t load On This Day
          </h2>
          <p className="max-w-xs text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            {isOffline
              ? 'Connect to the internet once today to cache today’s Wikimedia history feed for offline reading.'
              : 'Wikimedia took a little too long to respond. Tap retry to pull today’s historical milestones.'}
          </p>
          <button
            type="button"
            onClick={onReload}
            className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-300 active:scale-95"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      ) : (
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
              onNextCard={() => scrollToIndex(idx + 1)}
            />
          ))}
        </div>
      )}
    </div>
  );
};
