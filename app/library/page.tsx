"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Plus,
  Search,
  LayoutGrid,
  List,
  SlidersHorizontal,
  X,
  Library as LibraryIcon,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/src/components/app-shell";
import { useAuth } from "@/src/components/auth-provider";
import { authFetch } from "@/src/lib/supabase";
import { useLitaskStore } from "@/src/lib/store";
import { useIsMobile } from "@/hooks/use-mobile";
import type {
  CategoryItem,
  ChannelItem,
  TagItem,
  VideoItem,
} from "@/src/lib/types";
import {
  Button,
  EmptyState,
  Input,
  Skeleton,
} from "@/src/components/ui/primitives";
import { VideoCard } from "@/src/components/video-card";
import { AddVideoModal } from "@/src/components/add-video-modal";
import { ConfirmDialog } from "@/src/components/confirm-dialog";

export default function LibraryPage() {
  const { user } = useAuth();
  const isMobile = useIsMobile();
  const libraryView = useLitaskStore((s) => s.libraryView);
  const setLibraryView = useLitaskStore((s) => s.setLibraryView);
  const query = useLitaskStore((s) => s.libraryQuery);
  const setLibraryQuery = useLitaskStore((s) => s.setLibraryQuery);
  const resetLibraryQuery = useLitaskStore((s) => s.resetLibraryQuery);

  const effectiveView: "grid" | "list" =
    libraryView ?? (isMobile ? "list" : "grid");

  const [searchDraft, setSearchDraft] = useState(query.search);
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [channels, setChannels] = useState<ChannelItem[]>([]);
  const [tags, setTags] = useState<TagItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showFilters, setShowFilters] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<VideoItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Debounce search ~300ms
  useEffect(() => {
    const t = setTimeout(() => {
      if (searchDraft !== query.search) {
        setLibraryQuery({ search: searchDraft });
      }
    }, 300);
    return () => clearTimeout(t);
  }, [searchDraft, query.search, setLibraryQuery]);

  const loadMeta = useCallback(async () => {
    if (!user) return;
    try {
      const [catRes, chRes, tagRes] = await Promise.all([
        authFetch("/api/categories"),
        authFetch("/api/channels"),
        authFetch("/api/tags"),
      ]);
      if (catRes.ok) setCategories((await catRes.json()).categories ?? []);
      if (chRes.ok) setChannels((await chRes.json()).channels ?? []);
      if (tagRes.ok) setTags((await tagRes.json()).tags ?? []);
    } catch {
      // Non-blocking metadata load
    }
  }, [user]);

  const loadVideos = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (query.search) params.set("search", query.search);
      if (query.categoryId !== "all")
        params.set("categoryId", query.categoryId);
      if (query.channelId !== "all") params.set("channelId", query.channelId);
      if (query.tagId !== "all") params.set("tagId", query.tagId);
      if (query.progress !== "all") params.set("progress", query.progress);
      if (query.classification !== "all")
        params.set("classification", query.classification);
      if (query.hasNotes !== "all") params.set("hasNotes", query.hasNotes);
      if (query.dateAdded !== "all") params.set("dateAdded", query.dateAdded);
      params.set("sort", query.sort);

      const res = await authFetch(`/api/videos?${params.toString()}`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      setVideos(data.videos ?? []);
    } catch {
      toast.error("Failed to load library videos.");
    } finally {
      setLoading(false);
    }
  }, [user, query]);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      void loadMeta();
    });
    return () => cancelAnimationFrame(id);
  }, [loadMeta]);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      void loadVideos();
    });
    return () => cancelAnimationFrame(id);
  }, [loadVideos]);

  const handleToggleView = async (next: "grid" | "list") => {
    setLibraryView(next);
    try {
      await authFetch("/api/preferences", {
        method: "PATCH",
        body: JSON.stringify({ libraryView: next }),
      });
    } catch {
      // Kept in Zustand
    }
  };

  const handleTogglePin = async (video: VideoItem) => {
    try {
      const res = await authFetch(`/api/videos/${video.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isPinned: !video.isPinned }),
      });
      if (!res.ok) throw new Error();
      toast.success(
        video.isPinned ? "Unpinned from Dashboard." : "Pinned to Dashboard.",
      );
      await loadVideos();
    } catch {
      toast.error("Failed to update pin.");
    }
  };

  const handleToggleWatchLater = async (video: VideoItem) => {
    try {
      if (video.isWatchLater) {
        const res = await authFetch(`/api/watch-later/${video.id}`, {
          method: "DELETE",
        });
        if (!res.ok) throw new Error();
        toast.success("Removed from Watch Later.");
      } else {
        const res = await authFetch("/api/watch-later", {
          method: "POST",
          body: JSON.stringify({ videoId: video.id }),
        });
        if (!res.ok) throw new Error();
        toast.success("Added to Watch Later.");
      }
      await loadVideos();
    } catch {
      toast.error("Failed to update Watch Later.");
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await authFetch(`/api/videos/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error();
      toast.success(
        "Video permanently deleted. Historical schedules preserved.",
      );
      setDeleteTarget(null);
      await loadVideos();
    } catch {
      toast.error("Failed to delete video.");
    } finally {
      setDeleting(false);
    }
  };

  const activeFilterCount = [
    query.categoryId,
    query.channelId,
    query.tagId,
    query.progress,
    query.classification,
    query.hasNotes,
    query.dateAdded,
  ].filter((v) => v !== "all").length;

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Toolbar Row (no duplicated navigation title or logo) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="h-4 w-4 text-[#6B7785] absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={searchDraft}
              onChange={(e) => setSearchDraft(e.target.value)}
              placeholder="Search videos, channels, tags, timestamps..."
              aria-label="Search library"
              className="pl-9 pr-8"
            />
            {searchDraft && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setSearchDraft("");
                  setLibraryQuery({ search: "" });
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B7785] hover:text-[#E6EDF3] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <Button
              variant={
                showFilters || activeFilterCount > 0 ? "secondary" : "outline"
              }
              size="sm"
              onClick={() => setShowFilters((s) => !s)}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
            </Button>

            <select
              value={query.sort}
              aria-label="Sort videos"
              onChange={(e) => setLibraryQuery({ sort: e.target.value })}
              className="h-8 px-2.5 rounded-md bg-[#151B23] border border-[#2A3441] text-xs text-[#E6EDF3] focus:outline-none focus:ring-2 focus:ring-[#36C98F]"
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

            <div
              role="group"
              aria-label="Layout view"
              className="inline-flex items-center rounded-md border border-[#2A3441] bg-[#151B23] p-0.5"
            >
              <button
                type="button"
                aria-label="Grid view"
                aria-pressed={effectiveView === "grid"}
                onClick={() => handleToggleView("grid")}
                className={`h-7 w-7 rounded flex items-center justify-center cursor-pointer ${
                  effectiveView === "grid"
                    ? "bg-[#1C2530] text-[#E6EDF3]"
                    : "text-[#919EAD] hover:text-[#E6EDF3]"
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="List view"
                aria-pressed={effectiveView === "list"}
                onClick={() => handleToggleView("list")}
                className={`h-7 w-7 rounded flex items-center justify-center cursor-pointer ${
                  effectiveView === "list"
                    ? "bg-[#1C2530] text-[#E6EDF3]"
                    : "text-[#919EAD] hover:text-[#E6EDF3]"
                }`}
              >
                <List className="h-3.5 w-3.5" />
              </button>
            </div>

            <Button
              variant="primary"
              size="sm"
              onClick={() => setAddOpen(true)}
            >
              <Plus className="h-3.5 w-3.5" />
              Add Video
            </Button>
          </div>
        </div>

        {/* Collapsible Filter Panel */}
        {showFilters && (
          <div className="rounded-lg border border-[#2A3441] bg-[#151B23] p-4 space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              <FilterSelect
                label="Category"
                value={query.categoryId}
                onChange={(v) => setLibraryQuery({ categoryId: v })}
                options={[
                  { value: "all", label: "All Categories" },
                  { value: "uncategorized", label: "Uncategorized" },
                  ...categories.map((c) => ({ value: c.id, label: c.name })),
                ]}
              />
              <FilterSelect
                label="Channel"
                value={query.channelId}
                onChange={(v) => setLibraryQuery({ channelId: v })}
                options={[
                  { value: "all", label: "All Channels" },
                  ...channels.map((c) => ({ value: c.id, label: c.name })),
                ]}
              />
              <FilterSelect
                label="Tag"
                value={query.tagId}
                onChange={(v) => setLibraryQuery({ tagId: v })}
                options={[
                  { value: "all", label: "All Tags" },
                  ...tags.map((t) => ({ value: t.id, label: t.name })),
                ]}
              />
              <FilterSelect
                label="Progress"
                value={query.progress}
                onChange={(v) => setLibraryQuery({ progress: v })}
                options={[
                  { value: "all", label: "Any Progress" },
                  { value: "not_started", label: "Not Started" },
                  { value: "in_progress", label: "In Progress" },
                  { value: "completed", label: "Completed" },
                ]}
              />
              <FilterSelect
                label="Timestamp Type"
                value={query.classification}
                onChange={(v) => setLibraryQuery({ classification: v })}
                options={[
                  { value: "all", label: "All Types" },
                  { value: "must_watch", label: "Must Watch" },
                  { value: "important", label: "Important" },
                  { value: "skip", label: "Skip" },
                  { value: "unclassified", label: "Unclassified" },
                ]}
              />
              <FilterSelect
                label="Notes"
                value={query.hasNotes}
                onChange={(v) => setLibraryQuery({ hasNotes: v })}
                options={[
                  { value: "all", label: "All" },
                  { value: "yes", label: "Has Notes" },
                  { value: "no", label: "No Notes" },
                ]}
              />
              <FilterSelect
                label="Date Added"
                value={query.dateAdded}
                onChange={(v) => setLibraryQuery({ dateAdded: v })}
                options={[
                  { value: "all", label: "Anytime" },
                  { value: "7d", label: "Last 7 days" },
                  { value: "30d", label: "Last 30 days" },
                  { value: "90d", label: "Last 90 days" },
                ]}
              />
            </div>
            {activeFilterCount > 0 && (
              <div className="flex justify-end">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSearchDraft("");
                    resetLibraryQuery();
                  }}
                >
                  Clear filters
                </Button>
              </div>
            )}
          </div>
        )}

        {/* Video Collection */}
        {loading ? (
          <div
            className={
              effectiveView === "grid"
                ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"
                : "space-y-3"
            }
          >
            {[0, 1, 2, 3].map((i) => (
              <Skeleton
                key={i}
                className={effectiveView === "grid" ? "h-64" : "h-28"}
              />
            ))}
          </div>
        ) : videos.length === 0 ? (
          <EmptyState
            icon={<LibraryIcon className="h-6 w-6" />}
            title={
              query.search || activeFilterCount > 0
                ? "No matching videos"
                : "Your library is empty"
            }
            description={
              query.search || activeFilterCount > 0
                ? "Adjust your search query or filters to see more videos."
                : "Add a YouTube URL to preview metadata and save it to your learning library."
            }
          />
        ) : (
          <div
            className={
              effectiveView === "grid"
                ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"
                : "space-y-3"
            }
          >
            {videos.map((video) => (
              <VideoCard
                key={video.id}
                video={video}
                view={effectiveView}
                onTogglePin={handleTogglePin}
                onToggleWatchLater={handleToggleWatchLater}
                onDelete={setDeleteTarget}
              />
            ))}
          </div>
        )}
      </div>

      <AddVideoModal
        open={addOpen}
        onOpenChange={setAddOpen}
        channels={channels}
        categories={categories}
        tags={tags}
        onTagCreated={(tag) => setTags((prev) => [...prev, tag])}
        onSaved={() => void loadVideos()}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Delete video permanently?"
        description={`Deleting "${deleteTarget?.displayTitle ?? ""}" will permanently remove this video, all of its timestamps, video notes, timestamp notes, and progress. Existing Learning Schedules will keep their historical snapshots marked as Source Deleted.`}
        confirmLabel="Delete Permanently"
        loading={deleting}
        onConfirm={confirmDelete}
      />
    </AppShell>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
}) {
  return (
    <div>
      <label className="block text-[11px] font-medium text-[#919EAD] mb-1">
        {label}
      </label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full h-8 px-2 rounded-md bg-[#0D1117] border border-[#2A3441] text-xs text-[#E6EDF3] focus:outline-none focus:ring-2 focus:ring-[#36C98F]"
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}
