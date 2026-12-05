import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BottomNav } from './components/BottomNav';
import { CollectionPickerModal } from './components/CollectionPickerModal';
import { CreateCardModal } from './components/CreateCardModal';
import { DiscoverView } from './components/DiscoverView';
import { FeedView } from './components/FeedView';
import { ProfileView } from './components/ProfileView';
import { StashView } from './components/StashView';
import { CURATED_IDEAS } from './data/curatedIdeas';
import { useImproovStore } from './hooks/useImproovStore';
import { usePwaInstall } from './hooks/usePwaInstall';
import { fetchLiveQuoteCard, fetchLiveWikipediaCard } from './services/liveFeeds';
import { ActiveTab, IdeaCard, TopicId } from './types';

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function App() {
  const {
    state,
    allKnownCardsMap,
    savedIdeaIdSet,
    likedIdSet,
    cacheLiveCard,
    toggleLike,
    toggleSaveInCollection,
    quickToggleSave,
    createCollection,
    deleteCollection,
    addCustomCard,
    deleteCustomCard,
    markCardRead,
    updateSettings,
    exportBackup,
  } = useImproovStore();

  const { canPromptInstall, isInstalled, isIos, promptInstall } = usePwaInstall();

  const [activeTab, setActiveTab] = useState<ActiveTab>('feed');
  const [activeTopicFilter, setActiveTopicFilter] = useState<TopicId | null>(null);
  const [feedCards, setFeedCards] = useState<IdeaCard[]>(() =>
    shuffleArray([...state.customCards, ...CURATED_IDEAS, ...state.cachedLiveCards.slice(-10)])
  );
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [pickerCard, setPickerCard] = useState<IdeaCard | null>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [focusCardId, setFocusCardId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const fetchingRef = useRef(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2400);
  }, []);

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Append fresh live cards (Wikipedia + Quotes) or reshuffled curated cards
  const loadMoreCards = useCallback(async () => {
    if (fetchingRef.current) return;
    fetchingRef.current = true;
    setIsLoadingMore(true);

    try {
      const seenIds = new Set(feedCards.map((c) => c.id));
      const additions: IdeaCard[] = [];

      if (!isOffline) {
        const tasks: Promise<IdeaCard | null>[] = [];
        if (state.settings.enableLiveWiki) {
          tasks.push(fetchLiveWikipediaCard(seenIds));
          tasks.push(fetchLiveWikipediaCard(seenIds));
        }
        if (state.settings.enableLiveQuotes) {
          tasks.push(fetchLiveQuoteCard(seenIds));
        }

        const results = await Promise.all(tasks);
        for (const card of results) {
          if (card && !seenIds.has(card.id)) {
            seenIds.add(card.id);
            additions.push(card);
            cacheLiveCard(card);
          }
        }
      }

      // If live fetch yielded few/no cards (e.g. offline), recycle curated cards smoothly
      if (additions.length < 2) {
        const extraCurated = shuffleArray(CURATED_IDEAS).slice(0, 6);
        for (const c of extraCurated) {
          if (!seenIds.has(c.id)) {
            additions.push(c);
          }
        }
      }

      if (additions.length > 0) {
        setFeedCards((prev) => [...prev, ...additions]);
      }
    } finally {
      fetchingRef.current = false;
      setIsLoadingMore(false);
    }
  }, [
    feedCards,
    isOffline,
    state.settings.enableLiveWiki,
    state.settings.enableLiveQuotes,
    cacheLiveCard,
  ]);

  // Seed 2 live cards shortly after initial mount so user experiences live sources right away
  useEffect(() => {
    if (isOffline) return;
    const timer = window.setTimeout(() => {
      if (state.settings.enableLiveWiki || state.settings.enableLiveQuotes) {
        const seen = new Set(feedCards.map((c) => c.id));
        Promise.all([
          state.settings.enableLiveWiki ? fetchLiveWikipediaCard(seen) : Promise.resolve(null),
          state.settings.enableLiveQuotes ? fetchLiveQuoteCard(seen) : Promise.resolve(null),
        ]).then((results) => {
          const valid = results.filter((r): r is IdeaCard => Boolean(r));
          if (valid.length === 0) return;
          valid.forEach(cacheLiveCard);
          setFeedCards((prev) => {
            const existing = new Set(prev.map((c) => c.id));
            const uniqueNew = valid.filter((v) => !existing.has(v.id));
            if (uniqueNew.length === 0) return prev;
            // Insert after the 2nd card so the user sees a live discovery quickly while scrolling
            const next = [...prev];
            next.splice(2, 0, ...uniqueNew);
            return next;
          });
        });
      }
    }, 900);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const displayedFeedCards = useMemo(() => {
    if (!activeTopicFilter) return feedCards;
    return feedCards.filter((c) => c.topic === activeTopicFilter);
  }, [feedCards, activeTopicFilter]);

  const allDiscoverableCards = useMemo(() => {
    const map = new Map<string, IdeaCard>();
    for (const c of state.customCards) map.set(c.id, c);
    for (const c of CURATED_IDEAS) map.set(c.id, c);
    for (const c of state.cachedLiveCards) map.set(c.id, c);
    for (const c of feedCards) map.set(c.id, c);
    return Array.from(map.values());
  }, [state.customCards, state.cachedLiveCards, feedCards]);

  const handleSelectTopic = useCallback(
    async (topicId: TopicId) => {
      setActiveTopicFilter(topicId);
      setActiveTab('feed');

      // If selecting live-wiki or quotes and we have few cards, fetch immediately
      const existingCount = feedCards.filter((c) => c.topic === topicId).length;
      if ((topicId === 'live-wiki' || topicId === 'quotes') && existingCount < 3 && !isOffline) {
        setIsLoadingMore(true);
        const seen = new Set(feedCards.map((c) => c.id));
        const fetched = await Promise.all([
          topicId === 'live-wiki'
            ? fetchLiveWikipediaCard(seen)
            : fetchLiveQuoteCard(seen),
          topicId === 'live-wiki'
            ? fetchLiveWikipediaCard(seen)
            : fetchLiveQuoteCard(seen),
          topicId === 'live-wiki'
            ? fetchLiveWikipediaCard(seen)
            : fetchLiveQuoteCard(seen),
        ]);
        const valid = fetched.filter((c): c is IdeaCard => Boolean(c));
        valid.forEach(cacheLiveCard);
        if (valid.length > 0) {
          setFeedCards((prev) => {
            const ids = new Set(prev.map((p) => p.id));
            return [...valid.filter((v) => !ids.has(v.id)), ...prev];
          });
        }
        setIsLoadingMore(false);
      }
    },
    [feedCards, isOffline, cacheLiveCard]
  );

  const handleOpenCardInFeed = useCallback(
    (cardId: string) => {
      setActiveTopicFilter(null);
      setFeedCards((prev) => {
        if (prev.some((c) => c.id === cardId)) return prev;
        const found = allKnownCardsMap.get(cardId);
        return found ? [found, ...prev] : prev;
      });
      setFocusCardId(cardId);
      setActiveTab('feed');
    },
    [allKnownCardsMap]
  );

  const handleShuffleFeed = useCallback(() => {
    setFeedCards((prev) => shuffleArray(prev));
    showToast('Fresh mix ready ✨');
  }, [showToast]);

  const handleFetchLivePack = useCallback(async () => {
    if (isOffline) {
      showToast('You are offline — showing curated library');
      return;
    }
    setIsLoadingMore(true);
    const seen = new Set(feedCards.map((c) => c.id));
    const results = await Promise.all([
      fetchLiveWikipediaCard(seen),
      fetchLiveWikipediaCard(seen),
      fetchLiveQuoteCard(seen),
    ]);
    const valid = results.filter((c): c is IdeaCard => Boolean(c));
    valid.forEach(cacheLiveCard);
    setIsLoadingMore(false);
    if (valid.length > 0) {
      setFeedCards((prev) => [...valid, ...prev]);
      setActiveTopicFilter(null);
      setFocusCardId(valid[0].id);
      setActiveTab('feed');
      showToast(`Added ${valid.length} fresh live ideas!`);
    } else {
      showToast('Could not reach live feeds right now');
    }
  }, [feedCards, isOffline, cacheLiveCard, showToast]);

  const handleShare = useCallback(
    async (card: IdeaCard) => {
      const text = `${card.title}\n\n${card.body}\n\nTakeaway: ${card.takeaway}\n— ${card.author} (via Improov)`;
      try {
        if (navigator.share) {
          await navigator.share({
            title: card.title,
            text,
            url: card.sourceUrl || window.location.href,
          });
          return;
        }
        await navigator.clipboard.writeText(text);
        showToast('Copied idea to clipboard');
      } catch {
        // User cancelled share sheet
      }
    },
    [showToast]
  );

  const handleCreateCard = useCallback(
    (input: Omit<IdeaCard, 'id' | 'sourceType' | 'createdAt' | 'readTimeSec'>) => {
      const created = addCustomCard(input);
      setFeedCards((prev) => [created, ...prev]);
      setActiveTopicFilter(null);
      setFocusCardId(created.id);
      setActiveTab('feed');
      showToast('Card added to your Feed & Stash!');
    },
    [addCustomCard, showToast]
  );

  return (
    <div className="flex h-[100dvh] w-full items-center justify-center bg-[#f3f0e8] text-slate-900 dark:bg-[#07090e] dark:text-slate-100">
      {/* Mobile-first app shell (full screen on mobile, crisp phone column on desktop) */}
      <div className="relative flex h-full w-full max-w-[460px] flex-col overflow-hidden bg-[#f8f6f1] shadow-2xl dark:bg-[#0b0e14] sm:h-[min(94dvh,880px)] sm:rounded-[36px] sm:border sm:border-slate-200/80 dark:sm:border-white/10">
        {/* Main Viewport */}
        <main className="relative min-h-0 flex-1 overflow-hidden">
          {activeTab === 'feed' && (
            <FeedView
              cards={
                displayedFeedCards.length > 0 ? displayedFeedCards : CURATED_IDEAS
              }
              activeTopicFilter={activeTopicFilter}
              onClearTopicFilter={() => setActiveTopicFilter(null)}
              likedIdSet={likedIdSet}
              savedIdeaIdSet={savedIdeaIdSet}
              readTodayCount={state.stats.readTodayIds.length}
              dailyGoal={state.stats.dailyGoal}
              streakDays={state.stats.streakDays}
              isLoadingMore={isLoadingMore}
              isOffline={isOffline}
              onToggleLike={toggleLike}
              onQuickSave={(id) => {
                const wasSaved = savedIdeaIdSet.has(id);
                quickToggleSave(id);
                showToast(wasSaved ? 'Removed from Stash' : 'Saved to Stash 🔖');
              }}
              onOpenStashPicker={(card) => setPickerCard(card)}
              onShare={handleShare}
              onCardViewed={markCardRead}
              onNeedMoreCards={loadMoreCards}
              onShuffleFeed={handleShuffleFeed}
              initialFocusCardId={focusCardId}
              onClearInitialFocus={() => setFocusCardId(null)}
            />
          )}

          {activeTab === 'discover' && (
            <DiscoverView
              allCards={allDiscoverableCards}
              onSelectTopic={handleSelectTopic}
              onOpenCardInFeed={handleOpenCardInFeed}
              onOpenCreateModal={() => setIsCreateOpen(true)}
              onFetchLivePack={handleFetchLivePack}
              isFetchingLive={isLoadingMore}
            />
          )}

          {activeTab === 'stash' && (
            <StashView
              collections={state.collections}
              customCards={state.customCards}
              allKnownCardsMap={allKnownCardsMap}
              onCreateCollection={(name, emoji) => {
                createCollection(name, emoji);
                showToast(`Created "${name}" stash`);
              }}
              onDeleteCollection={deleteCollection}
              onRemoveFromCollection={toggleSaveInCollection}
              onDeleteCustomCard={(id) => {
                deleteCustomCard(id);
                setFeedCards((prev) => prev.filter((c) => c.id !== id));
                showToast('Deleted custom card');
              }}
              onOpenCardInFeed={handleOpenCardInFeed}
              onOpenCreateModal={() => setIsCreateOpen(true)}
            />
          )}

          {activeTab === 'profile' && (
            <ProfileView
              stats={state.stats}
              settings={state.settings}
              savedCount={savedIdeaIdSet.size}
              customCount={state.customCards.length}
              canPromptInstall={canPromptInstall}
              isInstalled={isInstalled}
              isIos={isIos}
              onPromptInstall={async () => {
                const outcome = await promptInstall();
                if (outcome === 'accepted') showToast('Improov installed! 🎉');
              }}
              onUpdateSettings={updateSettings}
              onExportBackup={() => {
                exportBackup();
                showToast('Exported Stash backup JSON');
              }}
              onOpenCreateModal={() => setIsCreateOpen(true)}
            />
          )}

          {/* Subtle Toast Banner */}
          {toast && (
            <div className="pointer-events-none absolute bottom-4 left-1/2 z-40 -translate-x-1/2 rounded-full bg-slate-900/95 px-4 py-2 text-xs font-semibold text-white shadow-lg backdrop-blur-md dark:bg-amber-400 dark:text-slate-950">
              {toast}
            </div>
          )}
        </main>

        {/* Bottom Tab Bar */}
        <BottomNav
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          savedCount={savedIdeaIdSet.size}
        />

        {/* Modals */}
        <CollectionPickerModal
          card={pickerCard}
          collections={state.collections}
          onClose={() => setPickerCard(null)}
          onToggleInCollection={toggleSaveInCollection}
          onCreateCollection={createCollection}
        />

        <CreateCardModal
          isOpen={isCreateOpen}
          onClose={() => setIsCreateOpen(false)}
          onCreate={handleCreateCard}
        />
      </div>
    </div>
  );
}

export default App;
