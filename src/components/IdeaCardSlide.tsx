import React, { useState } from 'react';
import {
  Bookmark,
  Check,
  ChevronDown,
  Clock,
  ExternalLink,
  FolderPlus,
  Heart,
  RotateCcw,
  Share2,
  Sparkles,
} from 'lucide-react';
import { TOPIC_MAP } from '../data/topics';
import { IdeaCard } from '../types';

interface IdeaCardSlideProps {
  card: IdeaCard;
  isLiked: boolean;
  isSaved: boolean;
  isFirstCard?: boolean;
  index: number;
  onToggleLike: () => void;
  onQuickSave: () => void;
  onOpenStashPicker: () => void;
  onShare: () => void;
  onNextCard: () => void;
  onMarkFlashbackReviewed?: () => void;
}

const SOURCE_BADGE_MAP: Record<IdeaCard['sourceType'], string> = {
  'morning-pack': 'Morning Pack',
  'wikimedia-daily': 'Wikimedia Daily',
  hackernews: 'Hacker News',
  wikiquote: 'Wikiquote',
  rss: 'RSS Essay',
  wikipedia: 'Wikipedia Live',
  quote: 'Live Quote',
  custom: 'Your Card',
  curated: 'Curated',
};

export const IdeaCardSlide: React.FC<IdeaCardSlideProps> = ({
  card,
  isLiked,
  isSaved,
  isFirstCard,
  onToggleLike,
  onQuickSave,
  onOpenStashPicker,
  onShare,
  onNextCard,
  onMarkFlashbackReviewed,
}) => {
  const topic = TOPIC_MAP[card.topic] || TOPIC_MAP['mental-models'];
  const [likePop, setLikePop] = useState(false);
  const [savePop, setSavePop] = useState(false);
  const [recalled, setRecalled] = useState(false);

  const handleLike = () => {
    setLikePop(true);
    onToggleLike();
    setTimeout(() => setLikePop(false), 300);
  };

  const handleSave = () => {
    setSavePop(true);
    onQuickSave();
    setTimeout(() => setSavePop(false), 300);
  };

  const handleRecalled = () => {
    setRecalled(true);
    onMarkFlashbackReviewed?.();
    setTimeout(() => onNextCard(), 350);
  };

  const sourceBadge = SOURCE_BADGE_MAP[card.sourceType] || 'Curated';

  return (
    <article
      data-card-id={card.id}
      className="snap-card relative flex h-full w-full shrink-0 flex-col justify-between overflow-hidden px-4 pt-16 pb-4 sm:px-6"
    >
      {/* Subtle topic-colored ambient glow */}
      <div
        className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full blur-3xl opacity-75 dark:opacity-100"
        style={{ background: topic.glowColor }}
      />
      <div
        className="pointer-events-none absolute -bottom-24 -left-24 h-64 w-64 rounded-full blur-3xl opacity-45 dark:opacity-60"
        style={{ background: topic.glowColor }}
      />

      {/* Main Card Surface */}
      <div className="relative z-10 flex min-h-0 flex-1 flex-col justify-between rounded-[28px] border border-slate-200/80 bg-white/90 p-5 shadow-xl shadow-slate-900/5 backdrop-blur-xl dark:border-white/10 dark:bg-[#131824]/92 dark:shadow-black/40 sm:p-6">
        {/* Spaced-Repetition Flashback Banner (#4) */}
        {card.flashbackLabel && (
          <div className="mb-3 flex items-center justify-between gap-2 rounded-2xl border border-amber-400/35 bg-amber-400/12 px-3 py-2">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-600 dark:text-amber-300">
              <RotateCcw className="h-3.5 w-3.5 shrink-0" />
              <span>{card.flashbackLabel}</span>
            </div>
            <button
              type="button"
              onClick={handleRecalled}
              disabled={recalled}
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-400 px-2.5 py-1 text-[11px] font-bold text-slate-950 transition hover:bg-amber-300 active:scale-95 disabled:opacity-60"
            >
              <Check className="h-3 w-3 stroke-[3]" />
              {recalled ? 'Logged' : 'Got it'}
            </button>
          </div>
        )}

        {/* Top Metadata Row */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold tracking-wide"
              style={{
                backgroundColor: `${topic.accentFrom}18`,
                borderColor: `${topic.accentFrom}40`,
                color: topic.accentFrom,
              }}
            >
              <span>{topic.emoji}</span>
              <span className="truncate">{topic.shortLabel}</span>
            </span>
            <span className="truncate rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:bg-white/5 dark:text-slate-400">
              {sourceBadge}
            </span>
          </div>

          <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
            <Clock className="h-3.5 w-3.5" />
            {card.readTimeSec}s
          </span>
        </div>

        {/* Scrollable Content Region inside Card */}
        <div className="no-scrollbar my-3 flex-1 overflow-y-auto pr-0.5">
          {card.imageUrl && (
            <div className="mb-3.5 overflow-hidden rounded-2xl border border-slate-200/60 dark:border-white/10">
              <img
                src={card.imageUrl}
                alt={card.title}
                loading="lazy"
                className="h-32 w-full object-cover sm:h-36"
              />
            </div>
          )}

          <h2 className="font-display text-[1.6rem] leading-[1.18] font-semibold tracking-tight text-slate-900 dark:text-slate-50 sm:text-[1.8rem]">
            {card.title}
          </h2>

          <p className="mt-3 text-[15px] leading-relaxed text-slate-700 dark:text-slate-300 sm:text-[15.5px]">
            {card.body}
          </p>

          {card.bullets && card.bullets.length > 0 && (
            <ul className="mt-3.5 space-y-2">
              {card.bullets.map((bullet, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 text-[14px] leading-snug text-slate-700 dark:text-slate-300"
                >
                  <span
                    className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: topic.accentFrom }}
                  />
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>
          )}

          {/* Key Takeaway Callout */}
          <div
            className="mt-4 rounded-2xl border p-3.5"
            style={{
              background: `linear-gradient(135deg, ${topic.accentFrom}14, ${topic.accentTo}08)`,
              borderColor: `${topic.accentFrom}33`,
            }}
          >
            <div
              className="mb-1 flex items-center gap-1.5 text-[11px] font-bold tracking-wider uppercase"
              style={{ color: topic.accentFrom }}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Key Takeaway
            </div>
            <p className="text-[14px] leading-snug font-medium text-slate-800 dark:text-slate-100">
              {card.takeaway}
            </p>
          </div>
        </div>

        {/* Attribution & Actions Footer */}
        <div className="border-t border-slate-200/70 pt-3 dark:border-white/10">
          <div className="mb-3 flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <div className="min-w-0 truncate">
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                {card.author}
              </span>
              {card.sourceTitle && (
                <span className="text-slate-400 dark:text-slate-500">
                  {' · '}
                  {card.sourceTitle}
                </span>
              )}
            </div>

            {card.sourceUrl && (
              <a
                href={card.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-1 font-semibold text-amber-600 hover:underline dark:text-amber-400"
              >
                Read
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleLike}
                aria-label={isLiked ? 'Unlike idea' : 'Like idea'}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition active:scale-95 ${
                  isLiked
                    ? 'bg-rose-500/15 text-rose-500 dark:text-rose-400'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80 dark:bg-white/6 dark:text-slate-300 dark:hover:bg-white/10'
                } ${likePop ? 'animate-pop' : ''}`}
              >
                <Heart className={`h-4 w-4 ${isLiked ? 'fill-current' : ''}`} />
                <span>{isLiked ? 'Inspired' : 'Inspire'}</span>
              </button>

              <button
                type="button"
                onClick={handleSave}
                aria-label={isSaved ? 'Remove from Stash' : 'Save to Stash'}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition active:scale-95 ${
                  isSaved
                    ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80 dark:bg-white/6 dark:text-slate-300 dark:hover:bg-white/10'
                } ${savePop ? 'animate-pop' : ''}`}
              >
                <Bookmark className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`} />
                <span>{isSaved ? 'Stashed' : 'Stash'}</span>
              </button>

              <button
                type="button"
                onClick={onOpenStashPicker}
                aria-label="Organize into collections"
                title="Add to collection"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-600 transition hover:bg-slate-200/80 active:scale-95 dark:bg-white/6 dark:text-slate-300 dark:hover:bg-white/10"
              >
                <FolderPlus className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onShare}
                aria-label="Share idea"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-600 transition hover:bg-slate-200/80 active:scale-95 dark:bg-white/6 dark:text-slate-300 dark:hover:bg-white/10"
              >
                <Share2 className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={onNextCard}
                aria-label="Next idea"
                title="Next idea"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-slate-900 text-white transition hover:bg-slate-800 active:scale-95 dark:bg-amber-400 dark:text-slate-950 dark:hover:bg-amber-300"
              >
                <ChevronDown className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {isFirstCard && (
        <div className="pointer-events-none mt-1.5 flex items-center justify-center gap-1 text-[11px] font-medium text-slate-400 dark:text-slate-500">
          <span>Swipe up for next insight</span>
        </div>
      )}
    </article>
  );
};
