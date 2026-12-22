"use client";

import React, { useState } from "react";
import Link from "next/link";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { MoreVertical, Pin, Clock, Trash2, Edit3, Play } from "lucide-react";
import { formatDurationCompact, formatSecondsHMS } from "@/src/lib/domain";
import type { VideoItem } from "@/src/lib/types";
import { ProgressBar } from "./ui/primitives";
import { cn } from "@/lib/utils";

export function VideoThumbnail({
  src,
  alt,
  durationSeconds,
  className,
}: {
  src?: string | null;
  alt: string;
  durationSeconds?: number;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  return (
    <div
      className={cn(
        "relative overflow-hidden bg-[#1C2530] aspect-video w-full shrink-0",
        className,
      )}
    >
      {src && !failed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="h-full w-full flex flex-col items-center justify-center bg-[#151B23] text-[#6B7785] gap-1.5">
          <Play className="h-6 w-6" />
          <span className="text-[11px]">No preview</span>
        </div>
      )}
      {durationSeconds !== undefined && durationSeconds > 0 && (
        <span className="absolute bottom-2 right-2 rounded bg-[#0D1117]/85 px-1.5 py-0.5 font-mono text-[11px] font-medium text-[#E6EDF3] tabular-nums">
          {formatSecondsHMS(durationSeconds)}
        </span>
      )}
    </div>
  );
}

export function VideoCard({
  video,
  view = "grid",
  onTogglePin,
  onToggleWatchLater,
  onEdit,
  onDelete,
  timestampHrefQuery,
  dragHandle,
}: {
  video: VideoItem;
  view?: "grid" | "list";
  onTogglePin?: (video: VideoItem) => void;
  onToggleWatchLater?: (video: VideoItem) => void;
  onEdit?: (video: VideoItem) => void;
  onDelete?: (video: VideoItem) => void;
  timestampHrefQuery?: string;
  dragHandle?: React.ReactNode;
}) {
  const href = timestampHrefQuery
    ? `/library/${video.id}${timestampHrefQuery}`
    : video.matchedTimestamp
      ? `/library/${video.id}?t=${video.matchedTimestamp.startSeconds}&ts=${video.matchedTimestamp.id}`
      : `/library/${video.id}`;

  const hasActions = Boolean(
    onTogglePin || onToggleWatchLater || onEdit || onDelete,
  );

  const channelLabel =
    video.channelName || video.youtubeChannelName || "Unknown channel";
  const tagsLine =
    video.tags.length > 0
      ? video.tags
          .map((t) => t.name)
          .slice(0, 3)
          .join(" · ")
      : null;

  return (
    <div
      className={cn(
        "group relative rounded-lg border border-[#2A3441] bg-[#151B23] transition-colors hover:border-[#3B4859] overflow-hidden",
        view === "list" && "flex items-stretch",
      )}
    >
      {dragHandle && (
        <div className="flex items-center justify-center pl-2 bg-[#151B23] shrink-0">
          {dragHandle}
        </div>
      )}

      {/* Whole card is a single navigation click area with no nested interactive controls */}
      <Link
        href={href}
        className={cn(
          "flex-1 min-w-0 block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#36C98F]",
          view === "list"
            ? "flex flex-row items-center gap-4 p-3"
            : "flex flex-col",
        )}
      >
        <div
          className={cn(
            view === "list"
              ? "w-36 sm:w-44 shrink-0 rounded-md overflow-hidden"
              : "w-full",
          )}
        >
          <VideoThumbnail
            src={video.thumbnailUrl}
            alt={video.displayTitle}
            durationSeconds={video.durationSeconds}
          />
        </div>

        <div
          className={cn(
            "flex-1 min-w-0 flex flex-col justify-between gap-2",
            view === "grid" ? "p-4 pr-10" : "py-0.5 pr-9",
          )}
        >
          <div>
            <h3 className="text-sm font-semibold text-[#E6EDF3] leading-snug line-clamp-2 group-hover:text-[#36C98F] transition-colors">
              {video.displayTitle}
            </h3>

            {/* Unboxed metadata with typographic separators */}
            <div className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[#919EAD]">
              <span className="truncate max-w-[160px]">{channelLabel}</span>
              {video.categoryName && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1">
                    <span
                      className="inline-block h-1.5 w-1.5 rounded-full shrink-0"
                      style={{
                        backgroundColor: video.categoryColor ?? "#36C98F",
                      }}
                      aria-hidden="true"
                    />
                    <span className="truncate max-w-[120px]">
                      {video.categoryName}
                    </span>
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {video.timestampCount} timestamps
              </span>
              {video.isPinned && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#36C98F] font-medium">Pinned</span>
                </>
              )}
            </div>

            {tagsLine && (
              <p className="mt-1 text-[11px] text-[#6B7785] truncate">
                {tagsLine}
              </p>
            )}

            {video.matchedTimestamp && (
              <p className="mt-1.5 text-xs text-[#36C98F] truncate">
                Match: {video.matchedTimestamp.title} (
                {formatSecondsHMS(video.matchedTimestamp.startSeconds)})
              </p>
            )}
          </div>

          <div className="pt-1 flex items-center gap-3">
            <ProgressBar value={video.progressPercent} className="flex-1" />
            <span className="text-[11px] font-mono text-[#919EAD] tabular-nums shrink-0">
              {video.progressPercent}%
            </span>
          </div>
          {view === "list" && video.durationSeconds > 0 && (
            <span className="hidden sm:inline text-[11px] text-[#6B7785] tabular-nums">
              {formatDurationCompact(video.durationSeconds)} total
            </span>
          )}
        </div>
      </Link>

      {/* Separate context menu outside the card Link (no nested interactive elements) */}
      {hasActions && (
        <div
          className={cn(
            "absolute z-10",
            view === "grid"
              ? "top-[calc(56.25%+0.75rem)] right-2.5"
              : "top-3 right-2.5",
          )}
        >
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <button
                type="button"
                aria-label={`Actions for ${video.displayTitle}`}
                className="h-8 w-8 rounded-md flex items-center justify-center text-[#919EAD] hover:text-[#E6EDF3] hover:bg-[#1C2530] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#36C98F]"
              >
                <MoreVertical className="h-4 w-4" />
              </button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                align="end"
                sideOffset={6}
                className="z-50 min-w-[180px] rounded-md border border-[#2A3441] bg-[#1C2530] p-1 text-sm text-[#E6EDF3]"
              >
                {onTogglePin && (
                  <DropdownMenu.Item
                    onSelect={() => onTogglePin(video)}
                    className="flex items-center gap-2 rounded px-2.5 py-2 text-xs hover:bg-[#2A3441] cursor-pointer outline-none"
                  >
                    <Pin className="h-3.5 w-3.5 text-[#919EAD]" />
                    <span>
                      {video.isPinned
                        ? "Unpin from Dashboard"
                        : "Pin to Dashboard"}
                    </span>
                  </DropdownMenu.Item>
                )}
                {onToggleWatchLater && (
                  <DropdownMenu.Item
                    onSelect={() => onToggleWatchLater(video)}
                    className="flex items-center gap-2 rounded px-2.5 py-2 text-xs hover:bg-[#2A3441] cursor-pointer outline-none"
                  >
                    <Clock className="h-3.5 w-3.5 text-[#919EAD]" />
                    <span>
                      {video.isWatchLater
                        ? "Remove from Watch Later"
                        : "Add to Watch Later"}
                    </span>
                  </DropdownMenu.Item>
                )}
                {onEdit && (
                  <DropdownMenu.Item
                    onSelect={() => onEdit(video)}
                    className="flex items-center gap-2 rounded px-2.5 py-2 text-xs hover:bg-[#2A3441] cursor-pointer outline-none"
                  >
                    <Edit3 className="h-3.5 w-3.5 text-[#919EAD]" />
                    <span>Edit Details</span>
                  </DropdownMenu.Item>
                )}
                {onDelete && (
                  <DropdownMenu.Item
                    onSelect={() => onDelete(video)}
                    className="flex items-center gap-2 rounded px-2.5 py-2 text-xs text-[#F06C75] hover:bg-[#F06C75]/15 cursor-pointer outline-none"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete Video</span>
                  </DropdownMenu.Item>
                )}
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        </div>
      )}
    </div>
  );
}
