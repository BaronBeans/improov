import React, { useState } from 'react';
import {
  BookOpen,
  Bookmark,
  Calendar,
  CheckCircle2,
  Download,
  Flame,
  Globe,
  Moon,
  Newspaper,
  Plus,
  RotateCcw,
  Rss,
  Share,
  Smartphone,
  Sparkles,
  Sun,
  Trash2,
} from 'lucide-react';
import { AppSettings, UserStats } from '../types';

interface ProfileViewProps {
  stats: UserStats;
  settings: AppSettings;
  savedCount: number;
  customCount: number;
  dueFlashbackCount: number;
  canPromptInstall: boolean;
  isInstalled: boolean;
  isIos: boolean;
  onPromptInstall: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onAddCustomRss: (url: string) => boolean;
  onRemoveCustomRss: (url: string) => void;
  onExportBackup: () => void;
  onOpenCreateModal: () => void;
}

function getLast7Days(): Array<{ key: string; label: string }> {
  const days: Array<{ key: string; label: string }> = [];
  const names = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
    days.push({ key, label: names[d.getDay()] });
  }
  return days;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  stats,
  settings,
  savedCount,
  customCount,
  dueFlashbackCount,
  canPromptInstall,
  isInstalled,
  isIos,
  onPromptInstall,
  onUpdateSettings,
  onAddCustomRss,
  onRemoveCustomRss,
  onExportBackup,
  onOpenCreateModal,
}) => {
  const [rssInput, setRssInput] = useState('');
  const [rssError, setRssError] = useState('');

  const readToday = stats.readTodayIds.length;
  const pct = Math.min(100, Math.round((readToday / Math.max(1, stats.dailyGoal)) * 100));
  const last7 = getLast7Days();

  const handleAddRss = (e: React.FormEvent) => {
    e.preventDefault();
    setRssError('');
    if (!rssInput.trim()) return;
    const ok = onAddCustomRss(rssInput);
    if (ok) {
      setRssInput('');
    } else {
      setRssError('Enter a valid https:// RSS or Substack feed URL.');
    }
  };

  return (
    <div className="no-scrollbar h-full overflow-y-auto px-4 pt-safe pb-24 sm:px-6">
      {/* Header */}
      <div className="flex items-center justify-between pt-3 pb-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-300">
            <Sparkles className="h-3 w-3" />
            100% Free Forever · Zero Subscriptions
          </div>
          <h1 className="mt-1.5 font-display text-2xl font-bold text-slate-900 dark:text-white">
            Your Progress
          </h1>
        </div>

        <button
          type="button"
          onClick={() =>
            onUpdateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
          }
          aria-label="Toggle theme"
          className="flex h-10 w-10 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-700 transition hover:border-amber-400 dark:border-white/10 dark:bg-[#131824] dark:text-amber-300"
        >
          {settings.theme === 'dark' ? (
            <Sun className="h-5 w-5" />
          ) : (
            <Moon className="h-5 w-5" />
          )}
        </button>
      </div>

      {/* Daily Goal & Streak Hero Card */}
      <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#131824]">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Daily Learning Goal
            </p>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="font-display text-3xl font-bold text-slate-900 dark:text-white">
                {readToday}
              </span>
              <span className="text-sm font-medium text-slate-400">
                / {stats.dailyGoal} ideas today
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 rounded-2xl bg-amber-500/15 px-3.5 py-2 text-amber-600 dark:text-amber-300">
            <Flame className="h-5 w-5 fill-amber-400 text-amber-500" />
            <div className="leading-tight">
              <div className="text-base font-bold">{stats.streakDays}</div>
              <div className="text-[10px] font-semibold uppercase opacity-80">Day Streak</div>
            </div>
          </div>
        </div>

        <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all duration-500"
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="mt-4 grid grid-cols-7 gap-1.5">
          {last7.map((d) => {
            const active = stats.activeDates.includes(d.key);
            return (
              <div key={d.key} className="flex flex-col items-center gap-1">
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold transition ${
                    active
                      ? 'bg-amber-400 text-slate-950 shadow-sm shadow-amber-400/30'
                      : 'bg-slate-100 text-slate-400 dark:bg-white/5 dark:text-slate-500'
                  }`}
                >
                  {active ? '✓' : d.label}
                </div>
                <span className="text-[10px] font-medium text-slate-400">{d.label}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Quick Stats */}
      <div className="mt-3 grid grid-cols-3 gap-2.5">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 text-center dark:border-white/10 dark:bg-[#131824]">
          <BookOpen className="mx-auto h-4 w-4 text-cyan-500" />
          <div className="mt-1.5 text-lg font-bold text-slate-900 dark:text-white">
            {stats.totalReadIds.length}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">Ideas Read</div>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 text-center dark:border-white/10 dark:bg-[#131824]">
          <Bookmark className="mx-auto h-4 w-4 text-amber-500" />
          <div className="mt-1.5 text-lg font-bold text-slate-900 dark:text-white">
            {savedCount}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">Stashed</div>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 text-center dark:border-white/10 dark:bg-[#131824]">
          <Plus className="mx-auto h-4 w-4 text-emerald-500" />
          <div className="mt-1.5 text-lg font-bold text-slate-900 dark:text-white">
            {customCount}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">Created</div>
        </div>
      </div>

      {/* Install on Phone (PWA) Card */}
      <div className="mt-4 rounded-3xl border border-indigo-400/25 bg-gradient-to-br from-indigo-500/10 to-violet-500/10 p-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-indigo-500/20 text-indigo-500 dark:text-indigo-300">
            <Smartphone className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              {isInstalled ? 'Installed as App' : 'Install Improov on Your Phone'}
            </h2>
            {isInstalled ? (
              <p className="mt-0.5 flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Running in standalone PWA mode with offline support.
              </p>
            ) : canPromptInstall ? (
              <>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                  Add Improov to your home screen for full-screen swipe scrolling and offline access.
                </p>
                <button
                  type="button"
                  onClick={onPromptInstall}
                  className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-indigo-500 px-4 py-1.5 text-xs font-bold text-white transition hover:bg-indigo-400 active:scale-95"
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  Install App Now
                </button>
              </>
            ) : isIos ? (
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                In Safari, tap the <Share className="inline h-3.5 w-3.5" /> <strong>Share</strong>{' '}
                button and choose <strong>Add to Home Screen</strong>.
              </p>
            ) : (
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                Open your deployed URL in Chrome or Safari on your phone and tap{' '}
                <strong>Install App</strong> or <strong>Add to Home Screen</strong>.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Live Sources & Anti-Staleness Settings */}
      <div className="mt-4 space-y-2.5">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
          Sources &amp; Freshness
        </h2>

        {/* Daily Goal Selector */}
        <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white p-3.5 dark:border-white/10 dark:bg-[#131824]">
          <div>
            <div className="text-sm font-semibold text-slate-900 dark:text-white">
              Daily Goal
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Ideas to read each day
            </div>
          </div>
          <div className="flex gap-1">
            {[5, 10, 15, 20].map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => onUpdateSettings({ dailyGoal: g })}
                className={`rounded-xl px-2.5 py-1.5 text-xs font-bold transition ${
                  settings.dailyGoal === g
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-slate-100 text-slate-600 dark:bg-white/6 dark:text-slate-300'
                }`}
              >
                {g}
              </button>
            ))}
          </div>
        </div>

        {/* #1 Wikimedia Daily Featured + On This Day */}
        <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-slate-200/80 bg-white p-3.5 dark:border-white/10 dark:bg-[#131824]">
          <div className="flex items-center gap-3">
            <Calendar className="h-4 w-4 text-amber-500" />
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                Wikimedia Daily &amp; On This Day
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Featured articles, history &amp; trending knowledge daily
              </div>
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.enableDailyFeatured}
            onChange={(e) => onUpdateSettings({ enableDailyFeatured: e.target.checked })}
            className="h-5 w-5 accent-amber-400"
          />
        </label>

        {/* #1 Hacker News Front-Page Essays */}
        <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-slate-200/80 bg-white p-3.5 dark:border-white/10 dark:bg-[#131824]">
          <div className="flex items-center gap-3">
            <Newspaper className="h-4 w-4 text-orange-500" />
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                Hacker News Essays
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                High-signal science, tech &amp; craft articles
              </div>
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.enableHackerNews}
            onChange={(e) => onUpdateSettings({ enableHackerNews: e.target.checked })}
            className="h-5 w-5 accent-amber-400"
          />
        </label>

        {/* #2 Curated RSS Blogs */}
        <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-slate-200/80 bg-white p-3.5 dark:border-white/10 dark:bg-[#131824]">
          <div className="flex items-center gap-3">
            <Rss className="h-4 w-4 text-emerald-500" />
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                Curated RSS Blogs (Netlify)
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Farnam Street, Aeon, Psyche, Quanta &amp; more
              </div>
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.enableRssFeeds}
            onChange={(e) => onUpdateSettings({ enableRssFeeds: e.target.checked })}
            className="h-5 w-5 accent-amber-400"
          />
        </label>

        {/* #1 Wikipedia Live */}
        <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-slate-200/80 bg-white p-3.5 dark:border-white/10 dark:bg-[#131824]">
          <div className="flex items-center gap-3">
            <Globe className="h-4 w-4 text-blue-500" />
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                Wikipedia Random &amp; Concepts
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Mental models &amp; serendipitous discoveries
              </div>
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.enableLiveWiki}
            onChange={(e) => onUpdateSettings({ enableLiveWiki: e.target.checked })}
            className="h-5 w-5 accent-amber-400"
          />
        </label>

        {/* #1 Wikiquote & Quotes */}
        <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-slate-200/80 bg-white p-3.5 dark:border-white/10 dark:bg-[#131824]">
          <div className="flex items-center gap-3">
            <Sparkles className="h-4 w-4 text-fuchsia-500" />
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                Wikiquote &amp; Inspiration
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Philosopher &amp; scientist quotes with prompts
              </div>
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.enableLiveQuotes}
            onChange={(e) => onUpdateSettings({ enableLiveQuotes: e.target.checked })}
            className="h-5 w-5 accent-amber-400"
          />
        </label>

        {/* #4 Spaced-Repetition Flashbacks */}
        <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-slate-200/80 bg-white p-3.5 dark:border-white/10 dark:bg-[#131824]">
          <div className="flex items-center gap-3">
            <RotateCcw className="h-4 w-4 text-amber-400" />
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                Spaced-Repetition Flashbacks
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Resurface stashed ideas for recall
                {dueFlashbackCount > 0 ? ` (${dueFlashbackCount} due)` : ''}
              </div>
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.enableFlashbacks}
            onChange={(e) => onUpdateSettings({ enableFlashbacks: e.target.checked })}
            className="h-5 w-5 accent-amber-400"
          />
        </label>

        {/* #2 Custom RSS / Substack Subscriptions */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-white/10 dark:bg-[#131824]">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <Rss className="h-4 w-4 text-amber-400" />
            Your Custom RSS / Substack Feeds
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Paste any blog or Substack RSS URL (e.g.{' '}
            <code className="rounded bg-slate-100 px-1 py-0.5 text-[11px] dark:bg-white/10">
              https://example.substack.com/feed
            </code>
            ) to mix it into your feed on Netlify.
          </p>

          <form onSubmit={handleAddRss} className="mt-2.5 flex gap-2">
            <input
              type="url"
              value={rssInput}
              onChange={(e) => setRssInput(e.target.value)}
              placeholder="https://…/feed"
              className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-amber-400 dark:border-white/10 dark:bg-white/5 dark:text-white"
            />
            <button
              type="submit"
              className="shrink-0 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-300"
            >
              Add
            </button>
          </form>
          {rssError && <p className="mt-1.5 text-xs text-rose-500">{rssError}</p>}

          {settings.customRssUrls.length > 0 && (
            <ul className="mt-3 space-y-1.5">
              {settings.customRssUrls.map((url) => (
                <li
                  key={url}
                  className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs dark:bg-white/5"
                >
                  <span className="min-w-0 truncate text-slate-700 dark:text-slate-200">
                    {url.replace(/^https?:\/\//, '')}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemoveCustomRss(url)}
                    aria-label="Remove RSS feed"
                    className="shrink-0 text-slate-400 hover:text-rose-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={onOpenCreateModal}
            className="flex items-center justify-center gap-1.5 rounded-2xl bg-amber-400 py-3 text-xs font-bold text-slate-950 transition hover:bg-amber-300 active:scale-98"
          >
            <Plus className="h-4 w-4" />
            Create Idea Card
          </button>

          <button
            type="button"
            onClick={onExportBackup}
            className="flex items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white py-3 text-xs font-semibold text-slate-700 transition hover:border-amber-400 active:scale-98 dark:border-white/10 dark:bg-[#131824] dark:text-slate-200"
          >
            <Download className="h-4 w-4" />
            Export Stash JSON
          </button>
        </div>
      </div>
    </div>
  );
};
