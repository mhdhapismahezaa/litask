export type TimestampClassification =
  | "must_watch"
  | "important"
  | "skip"
  | "unclassified";
export type TimestampStatus = "not_started" | "in_progress" | "completed";
export type VideoProgressStatus = "not_started" | "in_progress" | "completed";

export interface TagColorPreset {
  id: string;
  label: string;
  bg: string;
  text: string;
  border: string;
}

/**
 * Curated identity color presets for Tags and Categories with WCAG AA text contrast.
 */
export const TAG_COLOR_PRESETS: TagColorPreset[] = [
  {
    id: "sky",
    label: "Sky",
    bg: "#1D3347",
    text: "#8CC8FF",
    border: "#2D4F6E",
  },
  {
    id: "mint",
    label: "Mint",
    bg: "#16362B",
    text: "#6FE0B4",
    border: "#245846",
  },
  {
    id: "amber",
    label: "Amber",
    bg: "#3B2F18",
    text: "#F0C56B",
    border: "#5F4B25",
  },
  {
    id: "coral",
    label: "Coral",
    bg: "#3D2227",
    text: "#F698A0",
    border: "#61343C",
  },
  {
    id: "indigo",
    label: "Indigo",
    bg: "#242947",
    text: "#A7B5FF",
    border: "#3A4270",
  },
  {
    id: "teal",
    label: "Teal",
    bg: "#16343A",
    text: "#6ED4E2",
    border: "#24555E",
  },
  {
    id: "plum",
    label: "Plum",
    bg: "#35223B",
    text: "#DC9FE8",
    border: "#55365E",
  },
  {
    id: "slate",
    label: "Slate",
    bg: "#222A35",
    text: "#C1CCD8",
    border: "#384556",
  },
];

export const CATEGORY_COLOR_PRESETS = [
  "#36C98F",
  "#4C9AFF",
  "#E9B44C",
  "#F06C75",
  "#8B9DF7",
  "#3CC5D8",
  "#C485DC",
  "#919EAD",
];

export function getTagPresetByBgOrId(color?: string | null): TagColorPreset {
  if (!color) return TAG_COLOR_PRESETS[0];
  const lower = color.toLowerCase();
  return (
    TAG_COLOR_PRESETS.find(
      (p) => p.bg.toLowerCase() === lower || p.id === lower,
    ) ??
    TAG_COLOR_PRESETS.find((p) => p.text.toLowerCase() === lower) ??
    TAG_COLOR_PRESETS[0]
  );
}

/**
 * Normalizes a Category or Tag name for case-insensitive and whitespace-insensitive uniqueness.
 */
export function normalizeLabel(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}

export function cleanDisplayLabel(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

/**
 * Strictly extracts an 11-character YouTube Video ID from supported YouTube URL formats.
 */
const ALLOWED_YT_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtu.be",
  "www.youtu.be",
]);

const VIDEO_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;

export function extractYouTubeVideoId(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  if (VIDEO_ID_REGEX.test(trimmed)) {
    return trimmed;
  }

  let parsed: URL;
  try {
    parsed = new URL(
      trimmed.startsWith("http") ? trimmed : `https://${trimmed}`,
    );
  } catch {
    return null;
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_YT_HOSTS.has(host)) {
    return null;
  }

  if (host === "youtu.be" || host === "www.youtu.be") {
    const seg = parsed.pathname.split("/").filter(Boolean)[0];
    return seg && VIDEO_ID_REGEX.test(seg) ? seg : null;
  }

  const vParam = parsed.searchParams.get("v");
  if (vParam && VIDEO_ID_REGEX.test(vParam)) {
    return vParam;
  }

  const segments = parsed.pathname.split("/").filter(Boolean);
  if (
    segments.length >= 2 &&
    ["embed", "shorts", "live", "v"].includes(segments[0])
  ) {
    const candidate = segments[1];
    return VIDEO_ID_REGEX.test(candidate) ? candidate : null;
  }

  return null;
}

/**
 * Formats seconds into HH:MM:SS (always zero-padded).
 */
export function formatSecondsHMS(totalSeconds: number): string {
  const safe = Math.max(
    0,
    Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0),
  );
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return [hrs, mins, secs].map((n) => String(n).padStart(2, "0")).join(":");
}

/**
 * Formats seconds into a concise human-readable duration (e.g. "1h 24m", "18m 30s", "45s").
 */
export function formatDurationCompact(totalSeconds: number): string {
  const safe = Math.max(
    0,
    Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0),
  );
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
  }
  if (mins > 0) {
    return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
  }
  return `${secs}s`;
}

/**
 * Parses HH:MM:SS, MM:SS, or raw integer seconds into validated non-negative integer seconds.
 */
export function parseTimeInput(input: string): number | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  if (/^\d+$/.test(trimmed)) {
    const n = Number(trimmed);
    return Number.isSafeInteger(n) && n >= 0 ? n : null;
  }

  const parts = trimmed.split(":");
  if (parts.length !== 2 && parts.length !== 3) return null;

  if (
    !parts.every(
      (p) =>
        /^\d{1,2}$/.test(p) ||
        (parts.length === 3 && p === parts[0] && /^\d{1,3}$/.test(p)),
    )
  ) {
    return null;
  }

  const nums = parts.map(Number);
  if (nums.length === 2) {
    const [m, s] = nums;
    if (s >= 60) return null;
    return m * 60 + s;
  }

  const [h, m, s] = nums;
  if (m >= 60 || s >= 60) return null;
  return h * 3600 + m * 60 + s;
}

/**
 * Parses YouTube ISO 8601 duration (e.g. PT1H2M30S) to seconds.
 */
export function parseIsoDuration(iso: string): number {
  const match = iso.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!match) return 0;
  const h = Number(match[1] ?? 0);
  const m = Number(match[2] ?? 0);
  const s = Number(match[3] ?? 0);
  return h * 3600 + m * 60 + s;
}

/**
 * Validates a timestamp range against optional video duration.
 */
export function validateTimestampRange(
  startSeconds: number,
  endSeconds: number,
  videoDurationSeconds?: number,
): { valid: boolean; error?: string } {
  if (!Number.isFinite(startSeconds) || startSeconds < 0) {
    return { valid: false, error: "Start time cannot be negative." };
  }
  if (!Number.isFinite(endSeconds) || endSeconds <= startSeconds) {
    return { valid: false, error: "End time must be greater than start time." };
  }
  if (
    videoDurationSeconds &&
    videoDurationSeconds > 0 &&
    endSeconds > videoDurationSeconds
  ) {
    return {
      valid: false,
      error: `End time exceeds video duration (${formatSecondsHMS(videoDurationSeconds)}).`,
    };
  }
  return { valid: true };
}

/**
 * Weighted progress based on completed timestamp duration over total timestamp duration.
 */
export function calculateWeightedProgress(
  items: Array<{
    startSeconds: number;
    endSeconds: number;
    status: TimestampStatus;
  }>,
): number {
  if (!items.length) return 0;
  let totalDuration = 0;
  let completedDuration = 0;
  for (const item of items) {
    const dur = Math.max(0, item.endSeconds - item.startSeconds);
    totalDuration += dur;
    if (item.status === "completed") {
      completedDuration += dur;
    }
  }
  if (totalDuration <= 0) return 0;
  return Math.round((completedDuration / totalDuration) * 100);
}

/**
 * Derives video progress status from timestamps or watched position.
 */
export function deriveVideoProgressStatus(
  progressPercent: number,
  lastPositionSeconds: number,
  hasStartedTimestamp: boolean,
): VideoProgressStatus {
  if (progressPercent >= 100) return "completed";
  if (progressPercent > 0 || lastPositionSeconds > 0 || hasStartedTimestamp)
    return "in_progress";
  return "not_started";
}

/**
 * Categorizes target study duration per Litask specification.
 */
export function classifyTargetDuration(targetMinutes: number): {
  label: string;
  severity: "normal" | "warning";
} {
  const hours = targetMinutes / 60;
  if (hours < 4) return { label: "Light Study", severity: "normal" };
  if (hours <= 6) return { label: "Balanced Study", severity: "normal" };
  if (hours <= 8) return { label: "Intensive Study", severity: "normal" };
  if (hours <= 12) return { label: "Extended Study", severity: "warning" };
  return { label: "Overload Warning", severity: "warning" };
}

/**
 * Checks whether a timestamp exceeds a refreshed video duration.
 */
export function isTimestampOutOfRange(
  endSeconds: number,
  newVideoDurationSeconds: number,
): boolean {
  if (!newVideoDurationSeconds || newVideoDurationSeconds <= 0) return false;
  return endSeconds > newVideoDurationSeconds;
}

/**
 * Returns the display title (Custom Title if present, otherwise Original Title).
 */
export function getVideoDisplayTitle(video: {
  originalTitle: string;
  customTitle?: string | null;
}): string {
  const custom = video.customTitle?.trim();
  return custom && custom.length > 0 ? custom : video.originalTitle;
}

/**
 * Checks automatic timestamp completion safely:
 * only triggers when actual contiguous playback crosses endTime (not seeking past it).
 */
export function shouldAutoCompleteTimestamp(params: {
  previousTime: number;
  currentTime: number;
  endTime: number;
  isPlaying: boolean;
  wasSeeked: boolean;
  currentStatus: TimestampStatus;
}): boolean {
  if (!params.isPlaying || params.wasSeeked) return false;
  if (params.currentStatus === "completed") return false;
  const delta = params.currentTime - params.previousTime;
  // Require continuous forward playback jump <= 5 seconds so manual seeks do not count
  if (delta <= 0 || delta > 5) return false;
  return (
    params.previousTime < params.endTime &&
    params.currentTime >= params.endTime - 0.5
  );
}

/**
 * Builds continuous date buckets (filling zero-activity days) for Bar Chart / Heatmap.
 */
export function buildDailyActivitySeries(
  rows: Array<{
    activityDate: string;
    watchedSeconds: number;
    completedTimestampsCount: number;
  }>,
  dateKeys: string[],
): Array<{
  date: string;
  watchedSeconds: number;
  watchedMinutes: number;
  completedTimestamps: number;
}> {
  const map = new Map<
    string,
    { watchedSeconds: number; completedTimestamps: number }
  >();
  for (const row of rows) {
    const key = row.activityDate.slice(0, 10);
    const prev = map.get(key) ?? { watchedSeconds: 0, completedTimestamps: 0 };
    map.set(key, {
      watchedSeconds: prev.watchedSeconds + Math.max(0, row.watchedSeconds),
      completedTimestamps:
        prev.completedTimestamps + Math.max(0, row.completedTimestampsCount),
    });
  }
  return dateKeys.map((date) => {
    const agg = map.get(date) ?? { watchedSeconds: 0, completedTimestamps: 0 };
    return {
      date,
      watchedSeconds: agg.watchedSeconds,
      watchedMinutes: Math.round((agg.watchedSeconds / 60) * 10) / 10,
      completedTimestamps: agg.completedTimestamps,
    };
  });
}
