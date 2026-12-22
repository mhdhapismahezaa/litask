export interface ChannelItem {
  id: string;
  name: string;
  url: string;
  profileImageUrl: string | null;
  videoCount?: number;
  createdAt?: string;
}

export interface CategoryItem {
  id: string;
  name: string;
  color: string;
  videoCount?: number;
  createdAt?: string;
}

export interface TagItem {
  id: string;
  name: string;
  color: string;
  videoCount?: number;
  createdAt?: string;
}

export interface TimestampItem {
  id: string;
  videoId: string;
  title: string;
  description: string | null;
  startSeconds: number;
  endSeconds: number;
  classification: "must_watch" | "important" | "skip" | "unclassified";
  status: "not_started" | "in_progress" | "completed";
  sortOrder: number;
  isOutOfRange: boolean;
  hasNotes?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface VideoItem {
  id: string;
  youtubeVideoId: string;
  originalTitle: string;
  customTitle: string | null;
  displayTitle: string;
  youtubeChannelName: string | null;
  thumbnailUrl: string | null;
  durationSeconds: number;
  channelId: string | null;
  channelName: string | null;
  channelImageUrl?: string | null;
  categoryId: string | null;
  categoryName: string | null;
  categoryColor: string | null;
  lastPositionSeconds: number;
  lastWatchedAt: string | null;
  isPinned: boolean;
  progressPercent: number;
  progressStatus: "not_started" | "in_progress" | "completed";
  timestampCount: number;
  completedTimestampCount: number;
  hasNotes: boolean;
  isWatchLater: boolean;
  tags: TagItem[];
  matchedTimestamp?: {
    id: string;
    title: string;
    startSeconds: number;
    endSeconds: number;
  } | null;
  createdAt: string;
  updatedAt: string;
}

export interface LearningDayTimestampItem {
  id: string;
  learningDayId: string;
  timestampId: string | null;
  titleSnapshot: string;
  startSecondsSnapshot: number;
  endSecondsSnapshot: number;
  classificationSnapshot: "must_watch" | "important" | "skip" | "unclassified";
  status: "not_started" | "in_progress" | "completed";
  sortOrder: number;
  completedAt: string | null;
}

export interface LearningDayItem {
  id: string;
  scheduleDate: string;
  dayNumber: number;
  videoId: string | null;
  youtubeVideoIdSnapshot: string | null;
  videoTitleSnapshot: string;
  originalTitleSnapshot: string;
  customTitleSnapshot: string | null;
  channelNameSnapshot: string | null;
  thumbnailUrlSnapshot: string | null;
  targetMinutes: number;
  isSourceDeleted: boolean;
  selectedDurationSeconds: number;
  progressPercent: number;
  status: "not_started" | "in_progress" | "completed";
  timestampCount: number;
  completedTimestampCount: number;
  timestamps?: LearningDayTimestampItem[];
  createdAt: string;
}

export interface DailyActivityPoint {
  date: string;
  watchedSeconds: number;
  watchedMinutes: number;
  completedTimestamps: number;
}

export interface UserPreferencesState {
  sidebarCollapsed: boolean;
  libraryView: "grid" | "list";
  categoryView: "grid" | "list";
  channelView: "grid" | "list";
  watchLaterView: "grid" | "list";
  defaultTargetMinutes: number;
  timezone: string;
  displayName: string | null;
  email: string;
  avatarUrl: string | null;
}
