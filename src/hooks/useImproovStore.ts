import { useCallback, useEffect, useMemo, useState } from 'react';
import { CURATED_IDEAS } from '../data/curatedIdeas';
import { AppSettings, IdeaCard, StashCollection, TopicId, UserStats } from '../types';

const STORAGE_KEY = 'improov_state_v1';
const DAY_MS = 24 * 60 * 60 * 1000;
const STALE_WINDOW_MS = 30 * DAY_MS;

export function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getYesterdayKey(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

interface PersistedState {
  likedIds: string[];
  collections: StashCollection[];
  customCards: IdeaCard[];
  cachedLiveCards: IdeaCard[];
  stats: UserStats;
  settings: AppSettings;
}

const DEFAULT_COLLECTIONS: StashCollection[] = [
  {
    id: 'col-favorites',
    name: 'Saved Ideas',
    emoji: '🔖',
    ideaIds: [],
    createdAt: Date.now(),
  },
  {
    id: 'col-morning',
    name: 'Morning Fuel',
    emoji: '☀️',
    ideaIds: [],
    createdAt: Date.now() + 1,
  },
  {
    id: 'col-models',
    name: 'Mental Models',
    emoji: '🧠',
    ideaIds: [],
    createdAt: Date.now() + 2,
  },
];

const DEFAULT_STATE: PersistedState = {
  likedIds: [],
  collections: DEFAULT_COLLECTIONS,
  customCards: [],
  cachedLiveCards: [],
  stats: {
    streakDays: 0,
    lastActiveDate: '',
    activeDates: [],
    dailyGoal: 5,
    readTodayIds: [],
    readTodayDate: getTodayKey(),
    totalReadIds: [],
    seenAt: {},
    savedAt: {},
    reviewedAt: {},
  },
  settings: {
    theme: 'dark',
    enableLiveWiki: true,
    enableDailyFeatured: true,
    enableLiveQuotes: true,
    enableHackerNews: true,
    enableRssFeeds: true,
    enableFlashbacks: true,
    customRssUrls: [],
    selectedTopics: [],
    dailyGoal: 5,
  },
};

function loadState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    const today = getTodayKey();
    const stats: UserStats = {
      ...DEFAULT_STATE.stats,
      ...(parsed.stats || {}),
      seenAt: parsed.stats?.seenAt || {},
      savedAt: parsed.stats?.savedAt || {},
      reviewedAt: parsed.stats?.reviewedAt || {},
    };
    if (stats.readTodayDate !== today) {
      stats.readTodayDate = today;
      stats.readTodayIds = [];
    }
    return {
      likedIds: parsed.likedIds || [],
      collections:
        parsed.collections && parsed.collections.length > 0
          ? parsed.collections
          : DEFAULT_COLLECTIONS,
      customCards: parsed.customCards || [],
      cachedLiveCards: (parsed.cachedLiveCards || []).slice(-120),
      stats,
      settings: {
        ...DEFAULT_STATE.settings,
        ...(parsed.settings || {}),
        customRssUrls: parsed.settings?.customRssUrls || [],
      },
    };
  } catch {
    return DEFAULT_STATE;
  }
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function useImproovStore() {
  const [state, setState] = useState<PersistedState>(loadState);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [state]);

  useEffect(() => {
    const root = document.documentElement;
    if (state.settings.theme === 'dark') {
      root.classList.add('dark');
      root.classList.remove('light');
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', '#0b0e14');
    } else {
      root.classList.remove('dark');
      root.classList.add('light');
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', '#f8f6f1');
    }
  }, [state.settings.theme]);

  const allKnownCardsMap = useMemo(() => {
    const map = new Map<string, IdeaCard>();
    for (const c of CURATED_IDEAS) map.set(c.id, c);
    for (const c of state.cachedLiveCards) map.set(c.id, c);
    for (const c of state.customCards) map.set(c.id, c);
    return map;
  }, [state.cachedLiveCards, state.customCards]);

  const savedIdeaIdSet = useMemo(() => {
    const set = new Set<string>();
    for (const col of state.collections) {
      for (const id of col.ideaIds) set.add(id);
    }
    return set;
  }, [state.collections]);

  const likedIdSet = useMemo(() => new Set(state.likedIds), [state.likedIds]);

  const cacheLiveCards = useCallback((cards: IdeaCard[]) => {
    if (cards.length === 0) return;
    setState((prev) => {
      const existing = new Set(prev.cachedLiveCards.map((c) => c.id));
      const fresh = cards.filter((c) => !existing.has(c.id));
      if (fresh.length === 0) return prev;
      return {
        ...prev,
        cachedLiveCards: [...prev.cachedLiveCards, ...fresh].slice(-120),
      };
    });
  }, []);

  const cacheLiveCard = useCallback(
    (card: IdeaCard) => cacheLiveCards([card]),
    [cacheLiveCards]
  );

  const toggleLike = useCallback((ideaId: string) => {
    setState((prev) => {
      const exists = prev.likedIds.includes(ideaId);
      return {
        ...prev,
        likedIds: exists
          ? prev.likedIds.filter((id) => id !== ideaId)
          : [...prev.likedIds, ideaId],
      };
    });
  }, []);

  const toggleSaveInCollection = useCallback((ideaId: string, collectionId: string) => {
    setState((prev) => {
      const nextCollections = prev.collections.map((col) => {
        if (col.id !== collectionId) return col;
        const exists = col.ideaIds.includes(ideaId);
        return {
          ...col,
          ideaIds: exists
            ? col.ideaIds.filter((id) => id !== ideaId)
            : [ideaId, ...col.ideaIds],
        };
      });
      const isNowSaved = nextCollections.some((c) => c.ideaIds.includes(ideaId));
      const nextSavedAt = { ...prev.stats.savedAt };
      if (isNowSaved && !nextSavedAt[ideaId]) {
        nextSavedAt[ideaId] = Date.now();
      } else if (!isNowSaved) {
        delete nextSavedAt[ideaId];
      }
      return {
        ...prev,
        collections: nextCollections,
        stats: { ...prev.stats, savedAt: nextSavedAt },
      };
    });
  }, []);

  const quickToggleSave = useCallback((ideaId: string) => {
    setState((prev) => {
      const isSavedAnywhere = prev.collections.some((c) => c.ideaIds.includes(ideaId));
      const nextSavedAt = { ...prev.stats.savedAt };

      if (isSavedAnywhere) {
        delete nextSavedAt[ideaId];
        return {
          ...prev,
          collections: prev.collections.map((c) => ({
            ...c,
            ideaIds: c.ideaIds.filter((id) => id !== ideaId),
          })),
          stats: { ...prev.stats, savedAt: nextSavedAt },
        };
      }

      const targetId = prev.collections[0]?.id;
      nextSavedAt[ideaId] = Date.now();
      return {
        ...prev,
        collections: prev.collections.map((c) =>
          c.id === targetId ? { ...c, ideaIds: [ideaId, ...c.ideaIds] } : c
        ),
        stats: { ...prev.stats, savedAt: nextSavedAt },
      };
    });
  }, []);

  const createCollection = useCallback((name: string, emoji: string) => {
    const trimmed = name.trim();
    if (!trimmed) return null;
    const newCol: StashCollection = {
      id: `col-${Date.now()}`,
      name: trimmed,
      emoji: emoji || '✨',
      ideaIds: [],
      createdAt: Date.now(),
    };
    setState((prev) => ({
      ...prev,
      collections: [...prev.collections, newCol],
    }));
    return newCol;
  }, []);

  const deleteCollection = useCallback((collectionId: string) => {
    setState((prev) => {
      if (prev.collections.length <= 1) return prev;
      return {
        ...prev,
        collections: prev.collections.filter((c) => c.id !== collectionId),
      };
    });
  }, []);

  const addCustomCard = useCallback(
    (cardInput: Omit<IdeaCard, 'id' | 'sourceType' | 'createdAt' | 'readTimeSec'>) => {
      const words = `${cardInput.title} ${cardInput.body} ${cardInput.takeaway}`.split(/\s+/).length;
      const now = Date.now();
      const newCard: IdeaCard = {
        ...cardInput,
        id: `custom-${now}`,
        sourceType: 'custom',
        createdAt: now,
        readTimeSec: Math.max(10, Math.round(words / 3.5)),
      };
      setState((prev) => ({
        ...prev,
        customCards: [newCard, ...prev.customCards],
        collections: prev.collections.map((c, idx) =>
          idx === 0 ? { ...c, ideaIds: [newCard.id, ...c.ideaIds] } : c
        ),
        stats: {
          ...prev.stats,
          savedAt: { ...prev.stats.savedAt, [newCard.id]: now },
        },
      }));
      return newCard;
    },
    []
  );

  const deleteCustomCard = useCallback((cardId: string) => {
    setState((prev) => ({
      ...prev,
      customCards: prev.customCards.filter((c) => c.id !== cardId),
      collections: prev.collections.map((c) => ({
        ...c,
        ideaIds: c.ideaIds.filter((id) => id !== cardId),
      })),
    }));
  }, []);

  const markCardRead = useCallback((ideaId: string) => {
    setState((prev) => {
      const now = Date.now();
      const today = getTodayKey();
      const yesterday = getYesterdayKey();
      const readToday =
        prev.stats.readTodayDate === today ? prev.stats.readTodayIds : [];

      const nextSeenAt = { ...prev.stats.seenAt, [ideaId]: now };

      if (readToday.includes(ideaId)) {
        return {
          ...prev,
          stats: { ...prev.stats, seenAt: nextSeenAt },
        };
      }

      const nextReadToday = [...readToday, ideaId];
      const nextTotalRead = prev.stats.totalReadIds.includes(ideaId)
        ? prev.stats.totalReadIds
        : [...prev.stats.totalReadIds, ideaId];

      let nextStreak = prev.stats.streakDays;
      let nextLastActive = prev.stats.lastActiveDate;
      const nextActiveDates = prev.stats.activeDates.includes(today)
        ? prev.stats.activeDates
        : [...prev.stats.activeDates.slice(-60), today];

      if (nextLastActive !== today) {
        nextStreak = nextLastActive === yesterday ? prev.stats.streakDays + 1 : 1;
        nextLastActive = today;
      }

      return {
        ...prev,
        stats: {
          ...prev.stats,
          readTodayDate: today,
          readTodayIds: nextReadToday,
          totalReadIds: nextTotalRead,
          streakDays: nextStreak,
          lastActiveDate: nextLastActive,
          activeDates: nextActiveDates,
          seenAt: nextSeenAt,
        },
      };
    });
  }, []);

  /** #4: Mark a spaced-repetition Stash Flashback as reviewed */
  const markFlashbackReviewed = useCallback((ideaId: string) => {
    setState((prev) => ({
      ...prev,
      stats: {
        ...prev.stats,
        reviewedAt: { ...prev.stats.reviewedAt, [ideaId]: Date.now() },
      },
    }));
  }, []);

  /**
   * #4: Anti-staleness ranker — puts never-seen cards first, then cards unseen
   * for 30+ days, and pushes recently-read cards to the bottom.
   */
  const rankFreshCards = useCallback(
    (cards: IdeaCard[]): IdeaCard[] => {
      const now = Date.now();
      const unseen: IdeaCard[] = [];
      const aged: IdeaCard[] = [];
      const recent: IdeaCard[] = [];

      for (const card of cards) {
        const lastSeen = state.stats.seenAt[card.id];
        if (!lastSeen) {
          unseen.push(card);
        } else if (now - lastSeen >= STALE_WINDOW_MS) {
          aged.push(card);
        } else {
          recent.push(card);
        }
      }

      // Sort recently-seen oldest-first so you never see the exact same card twice in a row
      recent.sort(
        (a, b) => (state.stats.seenAt[a.id] || 0) - (state.stats.seenAt[b.id] || 0)
      );

      return [...shuffle(unseen), ...shuffle(aged), ...recent];
    },
    [state.stats.seenAt]
  );

  /**
   * #4: Spaced-repetition flashbacks — returns stashed cards due for recall
   * (saved >= 2 days ago and not reviewed in the last 3 days).
   */
  const dueFlashbackCards = useMemo((): IdeaCard[] => {
    if (!state.settings.enableFlashbacks) return [];
    const now = Date.now();
    const due: IdeaCard[] = [];

    for (const id of savedIdeaIdSet) {
      const card = allKnownCardsMap.get(id);
      if (!card) continue;
      const savedTs = state.stats.savedAt[id] || 0;
      const reviewedTs = state.stats.reviewedAt[id] || 0;
      const daysSinceSaved = Math.floor((now - savedTs) / DAY_MS);
      const daysSinceReviewed = reviewedTs ? Math.floor((now - reviewedTs) / DAY_MS) : 999;

      if (savedTs > 0 && daysSinceSaved >= 2 && daysSinceReviewed >= 3) {
        due.push({
          ...card,
          flashbackLabel: `Stashed ${daysSinceSaved}d ago · Spaced Recall`,
        });
      }
    }

    return due.slice(0, 4);
  }, [
    state.settings.enableFlashbacks,
    savedIdeaIdSet,
    allKnownCardsMap,
    state.stats.savedAt,
    state.stats.reviewedAt,
  ]);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
      stats:
        patch.dailyGoal !== undefined
          ? { ...prev.stats, dailyGoal: patch.dailyGoal }
          : prev.stats,
    }));
  }, []);

  const addCustomRssUrl = useCallback((rawUrl: string): boolean => {
    try {
      const parsed = new URL(rawUrl.trim());
      if (parsed.protocol !== 'https:') return false;
      const normalized = parsed.toString();
      setState((prev) => {
        if (prev.settings.customRssUrls.includes(normalized)) return prev;
        return {
          ...prev,
          settings: {
            ...prev.settings,
            customRssUrls: [...prev.settings.customRssUrls, normalized].slice(0, 10),
          },
        };
      });
      return true;
    } catch {
      return false;
    }
  }, []);

  const removeCustomRssUrl = useCallback((url: string) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        customRssUrls: prev.settings.customRssUrls.filter((u) => u !== url),
      },
    }));
  }, []);

  const toggleTopicFilter = useCallback((topicId: TopicId) => {
    setState((prev) => {
      const current = prev.settings.selectedTopics;
      const next = current.includes(topicId)
        ? current.filter((t) => t !== topicId)
        : [...current, topicId];
      return {
        ...prev,
        settings: { ...prev.settings, selectedTopics: next },
      };
    });
  }, []);

  const exportBackup = useCallback(() => {
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `improov-stash-${getTodayKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [state]);

  return {
    state,
    allKnownCardsMap,
    savedIdeaIdSet,
    likedIdSet,
    dueFlashbackCards,
    cacheLiveCard,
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
    toggleTopicFilter,
    exportBackup,
  };
}
