import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BottomNav } from './components/BottomNav';
import { CollectionPickerModal } from './components/CollectionPickerModal';
import { CreateCardModal } from './components/CreateCardModal';
import { DiscoverView } from './components/DiscoverView';
import { FeedView } from './components/FeedView';
import { OnThisDayView } from './components/OnThisDayView';
import { ProfileView } from './components/ProfileView';
import { StashView } from './components/StashView';
import { CURATED_IDEAS } from './data/curatedIdeas';
import { useImproovStore } from './hooks/useImproovStore';
import { usePwaInstall } from './hooks/usePwaInstall';
import {
  fetchHackerNewsCards,
  fetchLiveQuoteCard,
  fetchLiveWikipediaCard,
  fetchMorningPack,
  fetchOnThisDayCards,
  fetchRssCards,
  fetchWikimediaDailyCards,
} from './services/liveFeeds';
import { ActiveTab, DailyPackData, IdeaCard, TopicId } from './types';

function interleaveFlashbacks(cards: IdeaCard[], flashbacks: IdeaCard[]): IdeaCard[] {
  if (flashbacks.length === 0) return cards;
  const result = [...cards];
  let offset = 3;
  for (const fb of flashbacks) {
    // Avoid duplicating the same card right next to itself
    const existingIdx = result.findIndex((c) => c.id === fb.id);
    if (existingIdx !== -1) {
      result.splice(existingIdx, 1);
    }
    const insertAt = Math.min(offset, result.length);
    result.splice(insertAt, 0, fb);
    offset += 6;
  }
  return result;
}

export function App() {
  const {
    state,
    allKnownCardsMap,
    savedIdeaIdSet,
    likedIdSet,
    dueFlashbackCards,
    cacheLiveCards,
    toggleLike,
    toggleSaveInCollection,
    quickToggleSave,
    createCollection,
    deleteCollection,
    addCustomCard,
    deleteCustomCard,
    markCardRead,
    markFlashbackReviewed,
    rankFreshCards,
    updateSettings,
    addCustomRssUrl,
    removeCustomRssUrl,
    exportBackup,
  } = useImproovStore();

  const { canPromptInstall, isInstalled, isIos, promptInstall } = usePwaInstall();

  const [activeTab, setActiveTab] = useState<ActiveTab>('feed');
  const [activeTopicFilter, setActiveTopicFilter] = useState<TopicId | null>(null);
  const [morningPack, setMorningPack] = useState<DailyPackData | null>(null);
  const [onThisDayCards, setOnThisDayCards] = useState<IdeaCard[]>([]);
  const [isLoadingOtd, setIsLoadingOtd] = useState(false);
  const [feedCards, setFeedCards] = useState<IdeaCard[]>(() =>
    interleaveFlashbacks(
      rankFreshCards([
        ...state.customCards,
        ...CURATED_IDEAS,
        ...state.cachedLiveCards.slice(-15),
      ]),
      dueFlashbackCards
    )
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

  // Helper to pull a multi-source live batch (#1 Wikimedia/HN/Wikiquote + #2 Netlify RSS)
  const pullLiveBatch = useCallback(
    async (seenIds: Set<string>): Promise<IdeaCard[]> => {
      if (isOffline) return [];

      const [dailyCards, hnCards, rssCards, wikiCard, quoteCard] = await Promise.all([
        state.settings.enableDailyFeatured
          ? fetchWikimediaDailyCards(seenIds)
          : Promise.resolve([]),
        state.settings.enableHackerNews
          ? fetchHackerNewsCards(seenIds, 2)
          : Promise.resolve([]),
        state.settings.enableRssFeeds
          ? fetchRssCards(seenIds, state.settings.customRssUrls)
          : Promise.resolve([]),
        state.settings.enableLiveWiki
          ? fetchLiveWikipediaCard(seenIds)
          : Promise.resolve(null),
        state.settings.enableLiveQuotes
          ? fetchLiveQuoteCard(seenIds)
          : Promise.resolve(null),
      ]);

      const combined: IdeaCard[] = [
        ...dailyCards,
        ...rssCards.slice(0, 3),
        ...hnCards,
        ...(wikiCard ? [wikiCard] : []),
        ...(quoteCard ? [quoteCard] : []),
      ];

      const unique: IdeaCard[] = [];
      for (const c of combined) {
        if (!seenIds.has(c.id)) {
          seenIds.add(c.id);
          unique.push(c);
        }
      }

      if (unique.length > 0) {
        cacheLiveCards(unique);
      }
      return unique;
    },
    [
      isOffline,
      state.settings.enableDailyFeatured,
      state.settings.enableHackerNews,
      state.settings.enableRssFeeds,
      state.settings.customRssUrls,
      state.settings.enableLiveWiki,
      state.settings.enableLiveQuotes,
      cacheLiveCards,
    ]
  );

  // Append fresh live cards as the user scrolls near the bottom
  const loadMoreCards = useCallback(async () => {
    if (fetchingRef.current) return;
    fetchingRef.current = true;
    setIsLoadingMore(true);

    try {
      const seenIds = new Set(feedCards.map((c) => c.id));
      const additions = await pullLiveBatch(seenIds);

      if (additions.length < 2) {
        const extraCurated = rankFreshCards(CURATED_IDEAS).slice(0, 6);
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
  }, [feedCards, pullLiveBatch, rankFreshCards]);

  const loadOnThisDay = useCallback(async () => {
    setIsLoadingOtd(true);
    try {
      const cards = await fetchOnThisDayCards();
      if (cards.length > 0) {
        setOnThisDayCards(cards);
        cacheLiveCards(cards);
      }
    } finally {
      setIsLoadingOtd(false);
    }
  }, [cacheLiveCards]);

  // Fetch On This Day cards when switching to the tab (or prefetch once on mount)
  useEffect(() => {
    if (activeTab === 'on-this-day' && onThisDayCards.length === 0 && !isLoadingOtd) {
      loadOnThisDay();
    }
  }, [activeTab, onThisDayCards.length, isLoadingOtd, loadOnThisDay]);

  // Initial background hydration: #3 Morning Pack + #1/#2 fresh live cards
  useEffect(() => {
    let cancelled = false;

    // Load #3 Today's Morning Pack (works offline too if precached!)
    fetchMorningPack().then((pack) => {
      if (cancelled || !pack) return;
      setMorningPack(pack);
      cacheLiveCards(pack.cards);

      // Blend unread Morning Pack cards near the top of the feed
      setFeedCards((prev) => {
        const existing = new Set(prev.map((c) => c.id));
        const unreadPackCards = pack.cards.filter(
          (c) => !existing.has(c.id) && !state.stats.seenAt[c.id]
        );
        if (unreadPackCards.length === 0) return prev;
        const next = [...prev];
        next.splice(1, 0, ...unreadPackCards.slice(0, 3));
        return next;
      });
    });

    // Seed #1 & #2 live cards shortly after mount
    const timer = window.setTimeout(() => {
      if (cancelled || isOffline) return;
      const seen = new Set(feedCards.map((c) => c.id));
      pullLiveBatch(seen).then((fresh) => {
        if (cancelled || fresh.length === 0) return;
        setFeedCards((prev) => {
          const existing = new Set(prev.map((c) => c.id));
          const uniqueNew = fresh.filter((v) => !existing.has(v.id));
          if (uniqueNew.length === 0) return prev;
          const next = [...prev];
          next.splice(2, 0, ...uniqueNew);
          return next;
        });
      });
    }, 800);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const displayedFeedCards = useMemo(() => {
    if (!activeTopicFilter) return feedCards;
    if (activeTopicFilter === 'daily-pack' && morningPack) {
      return morningPack.cards;
    }
    return feedCards.filter((c) => c.topic === activeTopicFilter);
  }, [feedCards, activeTopicFilter, morningPack]);

  const allDiscoverableCards = useMemo(() => {
    const map = new Map<string, IdeaCard>();
    if (morningPack) {
      for (const c of morningPack.cards) map.set(c.id, c);
    }
    for (const c of state.customCards) map.set(c.id, c);
    for (const c of CURATED_IDEAS) map.set(c.id, c);
    for (const c of state.cachedLiveCards) map.set(c.id, c);
    for (const c of feedCards) map.set(c.id, c);
    return Array.from(map.values());
  }, [morningPack, state.customCards, state.cachedLiveCards, feedCards]);

  const handleSelectTopic = useCallback(
    async (topicId: TopicId) => {
      setActiveTopicFilter(topicId);
      setActiveTab('feed');

      if (topicId === 'daily-pack') return;

      const existingCount = feedCards.filter((c) => c.topic === topicId).length;
      if (
        (topicId === 'live-wiki' || topicId === 'quotes' || topicId === 'essays') &&
        existingCount < 3 &&
        !isOffline
      ) {
        setIsLoadingMore(true);
        const seen = new Set(feedCards.map((c) => c.id));
        let valid: IdeaCard[] = [];
        if (topicId === 'essays') {
          const [hn, rss] = await Promise.all([
            fetchHackerNewsCards(seen, 3),
            fetchRssCards(seen, state.settings.customRssUrls),
          ]);
          valid = [...rss, ...hn];
        } else if (topicId === 'live-wiki') {
          const [daily, w1, w2] = await Promise.all([
            fetchWikimediaDailyCards(seen),
            fetchLiveWikipediaCard(seen),
            fetchLiveWikipediaCard(seen),
          ]);
          valid = [...daily, ...(w1 ? [w1] : []), ...(w2 ? [w2] : [])];
        } else {
          const [q1, q2, q3] = await Promise.all([
            fetchLiveQuoteCard(seen),
            fetchLiveQuoteCard(seen),
            fetchLiveQuoteCard(seen),
          ]);
          valid = [q1, q2, q3].filter((c): c is IdeaCard => Boolean(c));
        }

        if (valid.length > 0) {
          cacheLiveCards(valid);
          setFeedCards((prev) => {
            const ids = new Set(prev.map((p) => p.id));
            return [...valid.filter((v) => !ids.has(v.id)), ...prev];
          });
        }
        setIsLoadingMore(false);
      }
    },
    [feedCards, isOffline, state.settings.customRssUrls, cacheLiveCards]
  );

  const handleStartMorningPack = useCallback(() => {
    if (!morningPack || morningPack.cards.length === 0) return;
    setActiveTopicFilter('daily-pack');
    setFocusCardId(morningPack.cards[0].id);
    setActiveTab('feed');
  }, [morningPack]);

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
    setFeedCards((prev) => interleaveFlashbacks(rankFreshCards(prev), dueFlashbackCards));
    showToast('Fresh unread mix ready ✨');
  }, [rankFreshCards, dueFlashbackCards, showToast]);

  const handleFetchLivePack = useCallback(async () => {
    if (isOffline) {
      showToast('You are offline — showing curated library');
      return;
    }
    setIsLoadingMore(true);
    const seen = new Set(feedCards.map((c) => c.id));
    const fresh = await pullLiveBatch(seen);
    setIsLoadingMore(false);
    if (fresh.length > 0) {
      setFeedCards((prev) => [...fresh, ...prev]);
      setActiveTopicFilter(null);
      setFocusCardId(fresh[0].id);
      setActiveTab('feed');
      showToast(`Added ${fresh.length} fresh live ideas!`);
    } else {
      showToast('Could not reach live feeds right now');
    }
  }, [feedCards, isOffline, pullLiveBatch, showToast]);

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

  const handleMarkFlashbackReviewed = useCallback(
    (id: string) => {
      markFlashbackReviewed(id);
      setFeedCards((prev) =>
        prev.map((c) => (c.id === id ? { ...c, flashbackLabel: undefined } : c))
      );
      showToast('Recall logged — see you next interval 🧠');
    },
    [markFlashbackReviewed, showToast]
  );

  return (
    <div className="flex h-[100dvh] w-full items-center justify-center bg-[#f3f0e8] text-slate-900 dark:bg-[#07090e] dark:text-slate-100">
      <div className="relative flex h-full w-full max-w-[460px] flex-col overflow-hidden bg-[#f8f6f1] shadow-2xl dark:bg-[#0b0e14] sm:h-[min(94dvh,880px)] sm:rounded-[36px] sm:border sm:border-slate-200/80 dark:sm:border-white/10">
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
              onMarkFlashbackReviewed={handleMarkFlashbackReviewed}
              initialFocusCardId={focusCardId}
              onClearInitialFocus={() => setFocusCardId(null)}
            />
          )}

          {activeTab === 'on-this-day' && (
            <OnThisDayView
              cards={onThisDayCards}
              isLoading={isLoadingOtd}
              isOffline={isOffline}
              likedIdSet={likedIdSet}
              savedIdeaIdSet={savedIdeaIdSet}
              onToggleLike={toggleLike}
              onQuickSave={(id) => {
                const wasSaved = savedIdeaIdSet.has(id);
                quickToggleSave(id);
                showToast(wasSaved ? 'Removed from Stash' : 'Saved to Stash 🔖');
              }}
              onOpenStashPicker={(card) => setPickerCard(card)}
              onShare={handleShare}
              onCardViewed={markCardRead}
              onReload={loadOnThisDay}
            />
          )}

          {activeTab === 'discover' && (
            <DiscoverView
              allCards={allDiscoverableCards}
              morningPack={morningPack}
              onStartMorningPack={handleStartMorningPack}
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
              dueFlashbackCount={dueFlashbackCards.length}
              canPromptInstall={canPromptInstall}
              isInstalled={isInstalled}
              isIos={isIos}
              onPromptInstall={async () => {
                const outcome = await promptInstall();
                if (outcome === 'accepted') showToast('Improov installed! 🎉');
              }}
              onUpdateSettings={updateSettings}
              onAddCustomRss={(url) => {
                const ok = addCustomRssUrl(url);
                if (ok) showToast('RSS feed added!');
                return ok;
              }}
              onRemoveCustomRss={(url) => {
                removeCustomRssUrl(url);
                showToast('RSS feed removed');
              }}
              onExportBackup={() => {
                exportBackup();
                showToast('Exported Stash backup JSON');
              }}
              onOpenCreateModal={() => setIsCreateOpen(true)}
            />
          )}

          {toast && (
            <div className="pointer-events-none absolute bottom-4 left-1/2 z-40 -translate-x-1/2 rounded-full bg-slate-900/95 px-4 py-2 text-xs font-semibold text-white shadow-lg backdrop-blur-md dark:bg-amber-400 dark:text-slate-950">
              {toast}
            </div>
          )}
        </main>

        <BottomNav
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          savedCount={savedIdeaIdSet.size}
        />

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
