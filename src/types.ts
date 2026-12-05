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
  | 'live-wiki'
  | 'quotes';

export type IdeaSourceType = 'curated' | 'wikipedia' | 'quote' | 'custom';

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
}

export interface AppSettings {
  theme: 'dark' | 'light';
  enableLiveWiki: boolean;
  enableLiveQuotes: boolean;
  selectedTopics: TopicId[];
  dailyGoal: number;
}

export type ActiveTab = 'feed' | 'discover' | 'stash' | 'profile';
