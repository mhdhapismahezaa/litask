// src/lib/validation.ts

import { z } from "zod";

const safeHttpUrlSchema = z
  .string()
  .trim()
  .url("Enter a valid URL.")
  .refine(
    (val) => {
      try {
        const u = new URL(val);
        return u.protocol === "https:" || u.protocol === "http:";
      } catch {
        return false;
      }
    },
    { message: "Only http:// and https:// URLs are allowed." },
  );

export const optionalSafeUrlSchema = z
  .string()
  .trim()
  .optional()
  .nullable()
  .transform((val) => (val && val.length > 0 ? val : null))
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const u = new URL(val);
        return u.protocol === "https:" || u.protocol === "http:";
      } catch {
        return false;
      }
    },
    { message: "Only http:// and https:// URLs are allowed." },
  );

export const uuidSchema = z.string().uuid("Invalid identifier.");

export const addVideoSchema = z.object({
  youtubeUrl: z.string().trim().min(1, "YouTube URL is required."),
  originalTitle: z.string().trim().min(1, "Title is required.").max(300),
  customTitle: z
    .string()
    .trim()
    .max(150, "Custom title must be at most 150 characters.")
    .optional()
    .nullable(),
  youtubeChannelName: z.string().trim().max(200).optional().nullable(),
  thumbnailUrl: optionalSafeUrlSchema,
  durationSeconds: z.coerce
    .number()
    .int()
    .min(0)
    .max(60 * 60 * 48)
    .default(0),
  channelId: z.string().uuid().optional().nullable().or(z.literal("")),
  categoryId: z.string().uuid().optional().nullable().or(z.literal("")),
  tagIds: z.array(z.string().uuid()).optional().default([]),
});

export const updateVideoSchema = z.object({
  customTitle: z
    .string()
    .trim()
    .max(150, "Custom title must be at most 150 characters.")
    .optional()
    .nullable(),
  channelId: z.string().uuid().optional().nullable().or(z.literal("")),
  categoryId: z.string().uuid().optional().nullable().or(z.literal("")),
  tagIds: z.array(z.string().uuid()).optional(),
  durationSeconds: z.coerce
    .number()
    .int()
    .min(0)
    .max(60 * 60 * 48)
    .optional(),
  lastPositionSeconds: z.coerce.number().int().min(0).optional(),
  isPinned: z.boolean().optional(),
  originalTitle: z.string().trim().min(1).max(300).optional(),
  youtubeChannelName: z.string().trim().max(200).optional().nullable(),
  thumbnailUrl: optionalSafeUrlSchema,
  markOutOfRange: z.boolean().optional(),
});

export const createTimestampSchema = z.object({
  title: z.string().trim().min(1, "Title is required.").max(200),
  description: z.string().trim().max(1000).optional().nullable(),
  startSeconds: z.number().int().min(0, "Start time cannot be negative."),
  endSeconds: z.number().int().min(1, "End time must be positive."),
  classification: z
    .enum(["must_watch", "important", "skip", "unclassified"])
    .default("unclassified"),
  status: z
    .enum(["not_started", "in_progress", "completed"])
    .default("not_started"),
});

export const updateTimestampSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().trim().max(1000).optional().nullable(),
  startSeconds: z.number().int().min(0).optional(),
  endSeconds: z.number().int().min(1).optional(),
  classification: z
    .enum(["must_watch", "important", "skip", "unclassified"])
    .optional(),
  status: z.enum(["not_started", "in_progress", "completed"]).optional(),
  sortOrder: z.number().int().min(0).optional(),
  learningDayId: z.string().uuid().optional(),
});

export const reorderTimestampsSchema = z.object({
  orderedIds: z.array(z.string().uuid()).min(1),
});

export const channelSchema = z.object({
  name: z.string().trim().min(1, "Channel name is required.").max(120),
  url: safeHttpUrlSchema,
  profileImageUrl: optionalSafeUrlSchema,
});

export const categorySchema = z.object({
  name: z.string().trim().min(1, "Category name is required.").max(80),
  color: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Invalid color value.")
    .default("#36C98F"),
});

export const tagSchema = z.object({
  name: z.string().trim().min(1, "Tag name is required.").max(60),
  color: z.string().trim().min(1).max(32).default("#1D3347"),
});

export const noteSchema = z.object({
  contentJson: z.record(z.string(), z.unknown()),
  contentHtml: z.string().max(200_000),
});

export const createScheduleSchema = z.object({
  scheduleDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD date format."),
  dayNumber: z.coerce.number().int().min(1).optional(),
  videoId: z.string().uuid("Select a video."),
  timestampIds: z
    .array(z.string().uuid())
    .min(1, "Select at least one timestamp."),
  targetMinutes: z.coerce
    .number()
    .int()
    .min(15, "Target must be at least 15 minutes.")
    .max(24 * 60),
});

export const updateScheduleSchema = z.object({
  scheduleDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  dayNumber: z.coerce.number().int().min(1).optional(),
  targetMinutes: z.coerce
    .number()
    .int()
    .min(15)
    .max(24 * 60)
    .optional(),
  timestampIds: z.array(z.string().uuid()).min(1).optional(),
});

export const updateScheduleTimestampSchema = z.object({
  status: z.enum(["not_started", "in_progress", "completed"]),
});

export const activityPingSchema = z.object({
  sessionKey: z.string().trim().min(8).max(120),
  activityDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  videoId: z.string().uuid().optional().nullable(),
  timestampId: z.string().uuid().optional().nullable(),
  learningDayId: z.string().uuid().optional().nullable(),
  watchedSeconds: z
    .number()
    .int()
    .min(0)
    .max(3600 * 6),
  completedTimestampsDelta: z
    .number()
    .int()
    .min(0)
    .max(50)
    .optional()
    .default(0),
  startedAt: z.string().datetime().optional(),
  endedAt: z.string().datetime().optional(),
  lastPositionSeconds: z.number().int().min(0).optional(),
});

export const preferencesSchema = z.object({
  sidebarCollapsed: z.boolean().optional(),
  libraryView: z.enum(["grid", "list"]).optional(),
  categoryView: z.enum(["grid", "list"]).optional(),
  channelView: z.enum(["grid", "list"]).optional(),
  watchLaterView: z.enum(["grid", "list"]).optional(),
  defaultTargetMinutes: z.coerce
    .number()
    .int()
    .min(15)
    .max(24 * 60)
    .optional(),
  timezone: z.string().trim().min(1).max(80).optional(),
  displayName: z.string().trim().max(120).optional().nullable(),
});

export const watchLaterReorderSchema = z.object({
  orderedVideoIds: z.array(z.string().uuid()).min(1),
});
