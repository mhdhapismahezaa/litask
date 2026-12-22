import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  date,
  jsonb,
  primaryKey,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  uid: text("uid").notNull().unique(),
  email: text("email").notNull(),
  displayName: text("display_name"),
  avatarUrl: text("avatar_url"),
  timezone: text("timezone").notNull().default("UTC"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const userPreferences = pgTable("user_preferences", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  sidebarCollapsed: boolean("sidebar_collapsed").notNull().default(false),
  libraryView: text("library_view").notNull().default("grid"),
  categoryView: text("category_view").notNull().default("grid"),
  channelView: text("channel_view").notNull().default("grid"),
  watchLaterView: text("watch_later_view").notNull().default("grid"),
  defaultTargetMinutes: integer("default_target_minutes")
    .notNull()
    .default(120),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const channels = pgTable(
  "channels",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    url: text("url").notNull(),
    profileImageUrl: text("profile_image_url"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("channels_user_id_idx").on(table.userId)],
);

export const categories = pgTable(
  "categories",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    normalizedName: text("normalized_name").notNull(),
    color: text("color").notNull().default("#36C98F"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("categories_user_normalized_uidx").on(
      table.userId,
      table.normalizedName,
    ),
    index("categories_user_id_idx").on(table.userId),
  ],
);

export const tags = pgTable(
  "tags",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    normalizedName: text("normalized_name").notNull(),
    color: text("color").notNull().default("#4C9AFF"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("tags_user_normalized_uidx").on(
      table.userId,
      table.normalizedName,
    ),
    index("tags_user_id_idx").on(table.userId),
  ],
);

export const videos = pgTable(
  "videos",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    youtubeVideoId: text("youtube_video_id").notNull(),
    originalTitle: text("original_title").notNull(),
    customTitle: text("custom_title"),
    youtubeChannelName: text("youtube_channel_name"),
    thumbnailUrl: text("thumbnail_url"),
    durationSeconds: integer("duration_seconds").notNull().default(0),
    channelId: uuid("channel_id").references(() => channels.id, {
      onDelete: "set null",
    }),
    categoryId: uuid("category_id").references(() => categories.id, {
      onDelete: "set null",
    }),
    lastPositionSeconds: integer("last_position_seconds").notNull().default(0),
    lastWatchedAt: timestamp("last_watched_at", { withTimezone: true }),
    isPinned: boolean("is_pinned").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("videos_user_youtube_uidx").on(
      table.userId,
      table.youtubeVideoId,
    ),
    index("videos_user_id_idx").on(table.userId),
    index("videos_channel_id_idx").on(table.channelId),
    index("videos_category_id_idx").on(table.categoryId),
    index("videos_last_watched_idx").on(table.userId, table.lastWatchedAt),
  ],
);

export const videoTags = pgTable(
  "video_tags",
  {
    videoId: uuid("video_id")
      .notNull()
      .references(() => videos.id, { onDelete: "cascade" }),
    tagId: uuid("tag_id")
      .notNull()
      .references(() => tags.id, { onDelete: "cascade" }),
  },
  (table) => [
    primaryKey({ columns: [table.videoId, table.tagId] }),
    index("video_tags_tag_id_idx").on(table.tagId),
  ],
);

export const timestamps = pgTable(
  "timestamps",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    videoId: uuid("video_id")
      .notNull()
      .references(() => videos.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description"),
    startSeconds: integer("start_seconds").notNull(),
    endSeconds: integer("end_seconds").notNull(),
    classification: text("classification").notNull().default("unclassified"),
    status: text("status").notNull().default("not_started"),
    sortOrder: integer("sort_order").notNull().default(0),
    isOutOfRange: boolean("is_out_of_range").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("timestamps_video_id_idx").on(table.videoId),
    index("timestamps_user_id_idx").on(table.userId),
  ],
);

export const videoNotes = pgTable(
  "video_notes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    videoId: uuid("video_id")
      .notNull()
      .unique()
      .references(() => videos.id, { onDelete: "cascade" }),
    contentJson: jsonb("content_json").notNull(),
    contentHtml: text("content_html").notNull().default(""),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("video_notes_user_id_idx").on(table.userId)],
);

export const timestampNotes = pgTable(
  "timestamp_notes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    timestampId: uuid("timestamp_id")
      .notNull()
      .unique()
      .references(() => timestamps.id, { onDelete: "cascade" }),
    contentJson: jsonb("content_json").notNull(),
    contentHtml: text("content_html").notNull().default(""),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("timestamp_notes_user_id_idx").on(table.userId)],
);

export const learningDays = pgTable(
  "learning_days",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    scheduleDate: date("schedule_date").notNull(),
    dayNumber: integer("day_number").notNull(),
    videoId: uuid("video_id").references(() => videos.id, {
      onDelete: "set null",
    }),
    youtubeVideoIdSnapshot: text("youtube_video_id_snapshot"),
    videoTitleSnapshot: text("video_title_snapshot").notNull(),
    originalTitleSnapshot: text("original_title_snapshot").notNull(),
    customTitleSnapshot: text("custom_title_snapshot"),
    channelNameSnapshot: text("channel_name_snapshot"),
    thumbnailUrlSnapshot: text("thumbnail_url_snapshot"),
    targetMinutes: integer("target_minutes").notNull(),
    isSourceDeleted: boolean("is_source_deleted").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("learning_days_user_date_uidx").on(
      table.userId,
      table.scheduleDate,
    ),
    index("learning_days_user_id_idx").on(table.userId),
  ],
);

export const learningDayTimestamps = pgTable(
  "learning_day_timestamps",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    learningDayId: uuid("learning_day_id")
      .notNull()
      .references(() => learningDays.id, { onDelete: "cascade" }),
    timestampId: uuid("timestamp_id").references(() => timestamps.id, {
      onDelete: "set null",
    }),
    titleSnapshot: text("title_snapshot").notNull(),
    startSecondsSnapshot: integer("start_seconds_snapshot").notNull(),
    endSecondsSnapshot: integer("end_seconds_snapshot").notNull(),
    classificationSnapshot: text("classification_snapshot")
      .notNull()
      .default("unclassified"),
    status: text("status").notNull().default("not_started"),
    sortOrder: integer("sort_order").notNull().default(0),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("ldt_learning_day_id_idx").on(table.learningDayId)],
);

export const watchLater = pgTable(
  "watch_later",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    videoId: uuid("video_id")
      .notNull()
      .references(() => videos.id, { onDelete: "cascade" }),
    sortOrder: integer("sort_order").notNull().default(0),
    addedAt: timestamp("added_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("watch_later_user_video_uidx").on(table.userId, table.videoId),
    index("watch_later_user_sort_idx").on(table.userId, table.sortOrder),
  ],
);

export const learningActivity = pgTable(
  "learning_activity",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    videoId: uuid("video_id").references(() => videos.id, {
      onDelete: "set null",
    }),
    timestampId: uuid("timestamp_id").references(() => timestamps.id, {
      onDelete: "set null",
    }),
    learningDayId: uuid("learning_day_id").references(() => learningDays.id, {
      onDelete: "set null",
    }),
    activityDate: date("activity_date").notNull(),
    watchedSeconds: integer("watched_seconds").notNull().default(0),
    completedTimestampsCount: integer("completed_timestamps_count")
      .notNull()
      .default(0),
    sessionKey: text("session_key").notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("learning_activity_user_session_uidx").on(
      table.userId,
      table.sessionKey,
    ),
    index("learning_activity_user_date_idx").on(
      table.userId,
      table.activityDate,
    ),
  ],
);
