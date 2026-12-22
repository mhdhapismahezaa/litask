"use client";

import React, { useMemo, useState } from "react";
import { LayoutGrid, List, Search } from "lucide-react";
import { useIsMobile } from "@/hooks/use-mobile";
import type { VideoItem } from "@/src/lib/types";
import { EmptyState, Input } from "./ui/primitives";
import { VideoCard } from "./video-card";

export function CollectionVideoView({
  videos,
  emptyTitle,
  emptyDescription,
  onChanged,
}: {
  videos: VideoItem[];
  emptyTitle: string;
  emptyDescription: string;
  onChanged?: () => void;
}) {
  const isMobile = useIsMobile();
  const [manualView, setManualView] = useState<"grid" | "list" | null>(null);
  const view = manualView ?? (isMobile ? "list" : "grid");
  const [search, setSearch] = useState("");
  const [progress, setProgress] = useState("all");
  const [sort, setSort] = useState("recent");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = [...videos];
    if (q) {
      list = list.filter(
        (v) =>
          v.displayTitle.toLowerCase().includes(q) ||
          v.originalTitle.toLowerCase().includes(q) ||
          (v.channelName ?? v.youtubeChannelName ?? "")
            .toLowerCase()
            .includes(q),
      );
    }
    if (progress !== "all") {
      list = list.filter((v) => v.progressStatus === progress);
    }
    list.sort((a, b) => {
      switch (sort) {
        case "oldest":
          return (
            new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
          );
        case "title_asc":
          return a.displayTitle.localeCompare(b.displayTitle);
        case "title_desc":
          return b.displayTitle.localeCompare(a.displayTitle);
        case "progress_high":
          return b.progressPercent - a.progressPercent;
        case "progress_low":
          return a.progressPercent - b.progressPercent;
        case "duration_long":
          return b.durationSeconds - a.durationSeconds;
        case "duration_short":
          return a.durationSeconds - b.durationSeconds;
        case "recent":
        default:
          return (
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
      }
    });
    return list;
  }, [videos, search, progress, sort]);

  void onChanged;

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="h-4 w-4 text-[#6B7785] absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter videos..."
            aria-label="Filter videos"
            className="pl-9"
          />
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={progress}
            aria-label="Filter by progress"
            onChange={(e) => setProgress(e.target.value)}
            className="h-8 px-2.5 rounded-md bg-[#151B23] border border-[#2A3441] text-xs text-[#E6EDF3]"
          >
            <option value="all">Any Progress</option>
            <option value="not_started">Not Started</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
          </select>
          <select
            value={sort}
            aria-label="Sort videos"
            onChange={(e) => setSort(e.target.value)}
            className="h-8 px-2.5 rounded-md bg-[#151B23] border border-[#2A3441] text-xs text-[#E6EDF3]"
          >
            <option value="recent">Recently Added</option>
            <option value="oldest">Oldest Added</option>
            <option value="title_asc">Title A–Z</option>
            <option value="title_desc">Title Z–A</option>
            <option value="progress_high">Highest Progress</option>
            <option value="progress_low">Lowest Progress</option>
            <option value="duration_long">Longest Duration</option>
            <option value="duration_short">Shortest Duration</option>
          </select>
          <div className="inline-flex items-center rounded-md border border-[#2A3441] bg-[#151B23] p-0.5">
            <button
              type="button"
              aria-label="Grid view"
              onClick={() => setManualView("grid")}
              className={`h-7 w-7 rounded flex items-center justify-center cursor-pointer ${
                view === "grid"
                  ? "bg-[#1C2530] text-[#E6EDF3]"
                  : "text-[#919EAD]"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-label="List view"
              onClick={() => setManualView("list")}
              className={`h-7 w-7 rounded flex items-center justify-center cursor-pointer ${
                view === "list"
                  ? "bg-[#1C2530] text-[#E6EDF3]"
                  : "text-[#919EAD]"
              }`}
            >
              <List className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState title={emptyTitle} description={emptyDescription} />
      ) : (
        <div
          className={
            view === "grid"
              ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"
              : "space-y-3"
          }
        >
          {filtered.map((video) => (
            <VideoCard key={video.id} video={video} view={view} />
          ))}
        </div>
      )}
    </div>
  );
}
