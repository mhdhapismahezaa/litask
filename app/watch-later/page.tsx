"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Clock, GripVertical, LayoutGrid, List } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/src/components/app-shell";
import { useAuth } from "@/src/components/auth-provider";
import { authFetch } from "@/src/lib/supabase";
import { useLitaskStore } from "@/src/lib/store";
import { useIsMobile } from "@/hooks/use-mobile";
import type { VideoItem } from "@/src/lib/types";
import { EmptyState, Skeleton } from "@/src/components/ui/primitives";
import { VideoCard } from "@/src/components/video-card";

type WatchLaterVideo = VideoItem & {
  watchLaterAddedAt: string;
  sortOrder: number;
};

function SortableWatchLaterCard({
  video,
  view,
  manualSortEnabled,
  onRemove,
}: {
  video: WatchLaterVideo;
  view: "grid" | "list";
  manualSortEnabled: boolean;
  onRemove: (v: VideoItem) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: video.id, disabled: !manualSortEnabled });

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.65 : 1,
      }}
    >
      <VideoCard
        video={video}
        view={view}
        onToggleWatchLater={onRemove}
        dragHandle={
          manualSortEnabled ? (
            <button
              type="button"
              {...attributes}
              {...listeners}
              aria-label={`Reorder ${video.displayTitle}`}
              className="h-8 w-6 flex items-center justify-center text-[#6B7785] hover:text-[#E6EDF3] cursor-grab active:cursor-grabbing"
            >
              <GripVertical className="h-4 w-4" />
            </button>
          ) : undefined
        }
      />
    </div>
  );
}

export default function WatchLaterPage() {
  const { user } = useAuth();
  const isMobile = useIsMobile();
  const storedView = useLitaskStore((s) => s.watchLaterView);
  const setStoredView = useLitaskStore((s) => s.setWatchLaterView);
  const view = storedView ?? (isMobile ? "list" : "grid");

  const [items, setItems] = useState<WatchLaterVideo[]>([]);
  const [sort, setSort] = useState("manual");
  const [loading, setLoading] = useState(true);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const loadItems = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await authFetch("/api/watch-later");
      if (!res.ok) throw new Error();
      const data = await res.json();
      setItems(data.items ?? []);
    } catch {
      toast.error("Failed to load Watch Later.");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      void loadItems();
    });
    return () => cancelAnimationFrame(id);
  }, [loadItems]);

  const sortedItems = useMemo(() => {
    const copy = [...items];
    switch (sort) {
      case "recent":
        return copy.sort(
          (a, b) =>
            new Date(b.watchLaterAddedAt).getTime() -
            new Date(a.watchLaterAddedAt).getTime(),
        );
      case "oldest":
        return copy.sort(
          (a, b) =>
            new Date(a.watchLaterAddedAt).getTime() -
            new Date(b.watchLaterAddedAt).getTime(),
        );
      case "title_asc":
        return copy.sort((a, b) =>
          a.displayTitle.localeCompare(b.displayTitle),
        );
      case "title_desc":
        return copy.sort((a, b) =>
          b.displayTitle.localeCompare(a.displayTitle),
        );
      case "recent_watched":
        return copy.sort(
          (a, b) =>
            (b.lastWatchedAt ? new Date(b.lastWatchedAt).getTime() : 0) -
            (a.lastWatchedAt ? new Date(a.lastWatchedAt).getTime() : 0),
        );
      case "progress_high":
        return copy.sort((a, b) => b.progressPercent - a.progressPercent);
      case "progress_low":
        return copy.sort((a, b) => a.progressPercent - b.progressPercent);
      case "manual":
      default:
        return copy;
    }
  }, [items, sort]);

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = items.findIndex((i) => i.id === active.id);
    const newIndex = items.findIndex((i) => i.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;

    const reordered = arrayMove(items, oldIndex, newIndex);
    const prev = items;
    setItems(reordered);

    try {
      const res = await authFetch("/api/watch-later/reorder", {
        method: "PATCH",
        body: JSON.stringify({ orderedVideoIds: reordered.map((r) => r.id) }),
      });
      if (!res.ok) throw new Error();
    } catch {
      setItems(prev);
      toast.error("Failed to save Watch Later order.");
    }
  };

  const handleRemove = async (video: VideoItem) => {
    try {
      const res = await authFetch(`/api/watch-later/${video.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error();
      setItems((prev) => prev.filter((i) => i.id !== video.id));
      toast.success("Removed from Watch Later.");
    } catch {
      toast.error("Failed to remove video.");
    }
  };

  const toggleView = async (next: "grid" | "list") => {
    setStoredView(next);
    try {
      await authFetch("/api/preferences", {
        method: "PATCH",
        body: JSON.stringify({ watchLaterView: next }),
      });
    } catch {
      // Saved locally
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-[#919EAD]">
            {sort === "manual"
              ? "Drag items to set your manual queue order."
              : `${items.length} saved video(s)`}
          </p>
          <div className="flex items-center gap-2">
            <select
              value={sort}
              aria-label="Sort Watch Later"
              onChange={(e) => setSort(e.target.value)}
              className="h-8 px-2.5 rounded-md bg-[#151B23] border border-[#2A3441] text-xs text-[#E6EDF3] focus:outline-none focus:ring-2 focus:ring-[#36C98F]"
            >
              <option value="manual">Manual Order</option>
              <option value="recent">Recently Added</option>
              <option value="oldest">Oldest Added</option>
              <option value="title_asc">Title A–Z</option>
              <option value="title_desc">Title Z–A</option>
              <option value="recent_watched">Recently Watched</option>
              <option value="progress_high">Highest Progress</option>
              <option value="progress_low">Lowest Progress</option>
            </select>

            <div className="inline-flex items-center rounded-md border border-[#2A3441] bg-[#151B23] p-0.5">
              <button
                type="button"
                aria-label="Grid view"
                onClick={() => toggleView("grid")}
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
                onClick={() => toggleView("list")}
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

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-56" />
            ))}
          </div>
        ) : sortedItems.length === 0 ? (
          <EmptyState
            icon={<Clock className="h-6 w-6" />}
            title="Watch Later is empty"
            description="Queue videos from My Library or a Video Workspace to study them next."
          />
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={sortedItems.map((i) => i.id)}
              strategy={
                view === "grid"
                  ? rectSortingStrategy
                  : verticalListSortingStrategy
              }
            >
              <div
                className={
                  view === "grid"
                    ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"
                    : "space-y-3"
                }
              >
                {sortedItems.map((video) => (
                  <SortableWatchLaterCard
                    key={video.id}
                    video={video}
                    view={view}
                    manualSortEnabled={sort === "manual"}
                    onRemove={handleRemove}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        )}
      </div>
    </AppShell>
  );
}
