import { useCallback, useEffect, useMemo, useState } from 'react';
import { CURATED_IDEAS } from '../data/curatedIdeas';
import { AppSettings, IdeaCard, StashCollection, TopicId, UserStats } from '../types';

const STORAGE_KEY = 'improov_state_v1';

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
  },
  settings: {
    theme: 'dark',
    enableLiveWiki: true,
    enableLiveQuotes: true,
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
    const stats = { ...DEFAULT_STATE.stats, ...(parsed.stats || {}) };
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
      cachedLiveCards: (parsed.cachedLiveCards || []).slice(-80),
      stats,
      settings: { ...DEFAULT_STATE.settings, ...(parsed.settings || {}) },
    };
  } catch {
    return DEFAULT_STATE;
  }
}

export function useImproovStore() {
  const [state, setState] = useState<PersistedState>(loadState);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors gracefully
    }
  }, [state]);

  // Apply theme class to document root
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

  const cacheLiveCard = useCallback((card: IdeaCard) => {
    setState((prev) => {
      if (prev.cachedLiveCards.some((c) => c.id === card.id)) return prev;
      return {
        ...prev,
        cachedLiveCards: [...prev.cachedLiveCards.slice(-79), card],
      };
    });
  }, []);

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
    setState((prev) => ({
      ...prev,
      collections: prev.collections.map((col) => {
        if (col.id !== collectionId) return col;
        const exists = col.ideaIds.includes(ideaId);
        return {
          ...col,
          ideaIds: exists
            ? col.ideaIds.filter((id) => id !== ideaId)
            : [ideaId, ...col.ideaIds],
        };
      }),
    }));
  }, []);

  const quickToggleSave = useCallback((ideaId: string) => {
    setState((prev) => {
      const isSavedAnywhere = prev.collections.some((c) => c.ideaIds.includes(ideaId));
      if (isSavedAnywhere) {
        return {
          ...prev,
          collections: prev.collections.map((c) => ({
            ...c,
            ideaIds: c.ideaIds.filter((id) => id !== ideaId),
          })),
        };
      }
      const targetId = prev.collections[0]?.id;
      return {
        ...prev,
        collections: prev.collections.map((c) =>
          c.id === targetId ? { ...c, ideaIds: [ideaId, ...c.ideaIds] } : c
        ),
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
      const newCard: IdeaCard = {
        ...cardInput,
        id: `custom-${Date.now()}`,
        sourceType: 'custom',
        createdAt: Date.now(),
        readTimeSec: Math.max(10, Math.round(words / 3.5)),
      };
      setState((prev) => ({
        ...prev,
        customCards: [newCard, ...prev.customCards],
        collections: prev.collections.map((c, idx) =>
          idx === 0 ? { ...c, ideaIds: [newCard.id, ...c.ideaIds] } : c
        ),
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
      const today = getTodayKey();
      const yesterday = getYesterdayKey();
      const readToday =
        prev.stats.readTodayDate === today ? prev.stats.readTodayIds : [];

      if (readToday.includes(ideaId)) return prev;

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
        if (nextLastActive === yesterday) {
          nextStreak = prev.stats.streakDays + 1;
        } else {
          nextStreak = 1;
        }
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
        },
      };
    });
  }, []);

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
    toggleTopicFilter,
    exportBackup,
  };
}
