export type TopicId =
  | 'mental-models'
  | 'stoicism'
  | 'psychology'
  | 'science'
  | 'productivity'
  | 'communication'
  | 'creativity'
  | 'health'
  | 'history'
  | 'essays'
  | 'live-wiki'
  | 'quotes'
  | 'daily-pack';

export type IdeaSourceType =
  | 'curated'
  | 'wikipedia'
  | 'wikimedia-daily'
  | 'hackernews'
  | 'wikiquote'
  | 'rss'
  | 'morning-pack'
  | 'quote'
  | 'custom';

export interface TopicMeta {
  id: TopicId;
  label: string;
  shortLabel: string;
  emoji: string;
  accentFrom: string;
  accentTo: string;
  badgeClass: string;
  glowColor: string;
  description: string;
}

export interface IdeaCard {
  id: string;
  topic: TopicId;
  title: string;
  body: string;
  bullets?: string[];
  takeaway: string;
  author: string;
  sourceTitle: string;
  sourceUrl?: string;
  sourceType: IdeaSourceType;
  readTimeSec: number;
  imageUrl?: string;
  createdAt?: number;
  /** Runtime-only flag when resurfaced as a spaced-repetition flashback */
  flashbackLabel?: string;
}

export interface DailyPackData {
  date: string;
  generatedAt: string;
  generator: 'gemini' | 'extractive';
  cards: IdeaCard[];
}

export interface StashCollection {
  id: string;
  name: string;
  emoji: string;
  ideaIds: string[];
  createdAt: number;
}

export interface UserStats {
  streakDays: number;
  lastActiveDate: string; // YYYY-MM-DD
  activeDates: string[]; // YYYY-MM-DD list
  dailyGoal: number;
  readTodayIds: string[];
  readTodayDate: string;
  totalReadIds: string[];
  /** Epoch ms when each card was last read (for 30-day anti-staleness) */
  seenAt: Record<string, number>;
  /** Epoch ms when each card was first stashed (for spaced-repetition flashbacks) */
  savedAt: Record<string, number>;
  /** Epoch ms when a stashed card was last reviewed as a flashback */
  reviewedAt: Record<string, number>;
}

export interface AppSettings {
  theme: 'dark' | 'light';
  enableLiveWiki: boolean;
  enableDailyFeatured: boolean;
  enableLiveQuotes: boolean;
  enableHackerNews: boolean;
  enableRssFeeds: boolean;
  enableFlashbacks: boolean;
  customRssUrls: string[];
  selectedTopics: TopicId[];
  dailyGoal: number;
}

export type ActiveTab = 'feed' | 'on-this-day' | 'discover' | 'stash' | 'profile';
