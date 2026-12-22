"use client";

import React, { useEffect, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X, RefreshCw, AlertTriangle, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { authFetch } from "@/src/lib/supabase";
import { formatSecondsHMS, parseTimeInput } from "@/src/lib/domain";
import type {
  CategoryItem,
  ChannelItem,
  TagItem,
  VideoItem,
} from "@/src/lib/types";
import { Button, Input, Label } from "./ui/primitives";
import { SearchableSelect } from "./searchable-select";
import { TagCombobox } from "./tag-combobox";

export function EditVideoModal({
  open,
  onOpenChange,
  video,
  channels,
  categories,
  tags,
  onTagCreated,
  onUpdated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  video: VideoItem;
  channels: ChannelItem[];
  categories: CategoryItem[];
  tags: TagItem[];
  onTagCreated: (tag: TagItem) => void;
  onUpdated: (video: VideoItem) => void;
}) {
  const [customTitle, setCustomTitle] = useState(video.customTitle ?? "");
  const [channelId, setChannelId] = useState(video.channelId ?? "");
  const [categoryId, setCategoryId] = useState(video.categoryId ?? "");
  const [tagIds, setTagIds] = useState<string[]>(video.tags.map((t) => t.id));
  const [durationStr, setDurationStr] = useState(
    formatSecondsHMS(video.durationSeconds),
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const id = requestAnimationFrame(() => {
      setCustomTitle(video.customTitle ?? "");
      setChannelId(video.channelId ?? "");
      setCategoryId(video.categoryId ?? "");
      setTagIds(video.tags.map((t) => t.id));
      setDurationStr(formatSecondsHMS(video.durationSeconds));
    });
    return () => cancelAnimationFrame(id);
  }, [open, video]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const durationSec = parseTimeInput(durationStr);
    if (durationSec === null) {
      toast.error("Invalid duration format.");
      return;
    }

    setSaving(true);
    try {
      const res = await authFetch(`/api/videos/${video.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          customTitle: customTitle.trim() || null,
          channelId: channelId || null,
          categoryId: categoryId || null,
          tagIds,
          durationSeconds: durationSec,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Failed to update video.");
        return;
      }
      onUpdated(data.video);
      if (data.outOfRangeCount > 0) {
        toast.warning(
          `${data.outOfRangeCount} timestamp(s) now exceed video duration.`,
        );
      } else {
        toast.success("Video details saved.");
      }
      onOpenChange(false);
    } catch {
      toast.error("Failed to save changes.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/70" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-lg border border-[#2A3441] bg-[#151B23] p-6 focus:outline-none">
          <div className="flex items-center justify-between mb-4">
            <Dialog.Title className="text-base font-semibold text-[#E6EDF3]">
              Edit Video Details
            </Dialog.Title>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              aria-label="Close"
              className="h-8 w-8 rounded flex items-center justify-center text-[#919EAD] hover:bg-[#1C2530] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <Label htmlFor="edit-custom-title">
                Custom Title (leave empty to use Original Title)
              </Label>
              <Input
                id="edit-custom-title"
                maxLength={150}
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder={video.originalTitle}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label>Channel</Label>
                <SearchableSelect
                  value={channelId}
                  onChange={setChannelId}
                  emptyLabel="No channel"
                  placeholder="Select channel..."
                  options={channels.map((c) => ({
                    value: c.id,
                    label: c.name,
                    imageUrl: c.profileImageUrl,
                  }))}
                />
              </div>
              <div>
                <Label>Category</Label>
                <SearchableSelect
                  value={categoryId}
                  onChange={setCategoryId}
                  emptyLabel="Uncategorized"
                  placeholder="Uncategorized"
                  options={categories.map((c) => ({
                    value: c.id,
                    label: c.name,
                    color: c.color,
                  }))}
                />
              </div>
            </div>
            <div>
              <Label htmlFor="edit-duration">Duration (HH:MM:SS)</Label>
              <Input
                id="edit-duration"
                value={durationStr}
                onChange={(e) => setDurationStr(e.target.value)}
                className="font-mono"
              />
            </div>
            <div>
              <Label>Tags</Label>
              <TagCombobox
                allTags={tags}
                selectedIds={tagIds}
                onChange={setTagIds}
                onTagCreated={onTagCreated}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={saving}>
                {saving ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

interface RefreshFieldDiff {
  key:
    | "originalTitle"
    | "youtubeChannelName"
    | "thumbnailUrl"
    | "durationSeconds";
  label: string;
  oldVal: string;
  newVal: string;
  rawNew: string | number | null;
}

export function RefreshMetadataModal({
  open,
  onOpenChange,
  video,
  onApplied,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  video: VideoItem;
  onApplied: (video: VideoItem, outOfRangeCount: number) => void;
}) {
  const [loading, setLoading] = useState(false);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [diffs, setDiffs] = useState<RefreshFieldDiff[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [fetchedOnce, setFetchedOnce] = useState(false);

  const checkMetadata = async () => {
    setLoading(true);
    setError(null);
    setDiffs([]);
    setFetchedOnce(false);
    try {
      const res = await authFetch("/api/youtube/metadata", {
        method: "POST",
        body: JSON.stringify({
          url: `https://www.youtube.com/watch?v=${video.youtubeVideoId}`,
          skipDuplicateCheck: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to fetch latest metadata.");
        return;
      }

      const nextDiffs: RefreshFieldDiff[] = [];
      if (data.originalTitle && data.originalTitle !== video.originalTitle) {
        nextDiffs.push({
          key: "originalTitle",
          label: "Original Title",
          oldVal: video.originalTitle,
          newVal: data.originalTitle,
          rawNew: data.originalTitle,
        });
      }
      if (
        data.youtubeChannelName &&
        data.youtubeChannelName !== video.youtubeChannelName
      ) {
        nextDiffs.push({
          key: "youtubeChannelName",
          label: "YouTube Channel Name",
          oldVal: video.youtubeChannelName || "—",
          newVal: data.youtubeChannelName,
          rawNew: data.youtubeChannelName,
        });
      }
      if (data.thumbnailUrl && data.thumbnailUrl !== video.thumbnailUrl) {
        nextDiffs.push({
          key: "thumbnailUrl",
          label: "Thumbnail URL",
          oldVal: video.thumbnailUrl || "—",
          newVal: data.thumbnailUrl,
          rawNew: data.thumbnailUrl,
        });
      }
      if (
        data.durationSeconds &&
        data.durationSeconds > 0 &&
        data.durationSeconds !== video.durationSeconds
      ) {
        nextDiffs.push({
          key: "durationSeconds",
          label: "Duration",
          oldVal: formatSecondsHMS(video.durationSeconds),
          newVal: formatSecondsHMS(data.durationSeconds),
          rawNew: data.durationSeconds,
        });
      }
      setDiffs(nextDiffs);
      setSelected(new Set(nextDiffs.map((d) => d.key)));
      setFetchedOnce(true);
    } catch {
      setError("Network error while checking YouTube metadata.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    const id = requestAnimationFrame(() => {
      void checkMetadata();
    });
    return () => cancelAnimationFrame(id);
    // Run on open
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const applySelected = async () => {
    const payload: Record<string, unknown> = {};
    for (const d of diffs) {
      if (selected.has(d.key)) {
        payload[d.key] = d.rawNew;
      }
    }
    if (Object.keys(payload).length === 0) return;
    setApplying(true);
    try {
      const res = await authFetch(`/api/videos/${video.id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to apply updates.");
        return;
      }
      onApplied(data.video, data.outOfRangeCount ?? 0);
      onOpenChange(false);
    } catch {
      setError("Failed to apply updates.");
    } finally {
      setApplying(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/70" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-lg border border-[#2A3441] bg-[#151B23] p-6 focus:outline-none">
          <div className="flex items-center justify-between mb-4">
            <Dialog.Title className="text-base font-semibold text-[#E6EDF3] flex items-center gap-2">
              <RefreshCw className="h-4 w-4 text-[#36C98F]" />
              Refresh Metadata
            </Dialog.Title>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              aria-label="Close"
              className="h-8 w-8 rounded flex items-center justify-center text-[#919EAD] hover:bg-[#1C2530] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {loading ? (
            <div className="py-10 flex items-center justify-center gap-2 text-sm text-[#919EAD]">
              <Loader2 className="h-4 w-4 animate-spin text-[#36C98F]" />
              Checking YouTube metadata...
            </div>
          ) : error ? (
            <div className="space-y-4">
              <div className="rounded-md border border-[#F06C75]/35 bg-[#F06C75]/10 p-3 text-xs text-[#F06C75] flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => onOpenChange(false)}>
                  Close
                </Button>
                <Button variant="secondary" onClick={checkMetadata}>
                  Retry
                </Button>
              </div>
            </div>
          ) : fetchedOnce && diffs.length === 0 ? (
            <div className="space-y-4">
              <p className="text-sm text-[#E6EDF3] py-4">
                Metadata is already up to date. Your Custom Title, Category,
                Channel, Tags, Notes, and Progress remain unchanged.
              </p>
              <div className="flex justify-end">
                <Button variant="secondary" onClick={() => onOpenChange(false)}>
                  Close
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-xs text-[#919EAD]">
                Select which updated metadata fields to apply. Custom Title,
                Notes, Timestamps, and Progress will not be overwritten.
              </p>
              <div className="space-y-2.5">
                {diffs.map((d) => {
                  const checked = selected.has(d.key);
                  return (
                    <label
                      key={d.key}
                      className="flex items-start gap-3 rounded-md border border-[#2A3441] bg-[#0D1117] p-3 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => {
                          setSelected((prev) => {
                            const next = new Set(prev);
                            if (next.has(d.key)) next.delete(d.key);
                            else next.add(d.key);
                            return next;
                          });
                        }}
                        className="mt-0.5 accent-[#36C98F]"
                      />
                      <div className="min-w-0 flex-1 text-xs space-y-1">
                        <p className="font-medium text-[#E6EDF3]">{d.label}</p>
                        <p className="text-[#6B7785] line-through truncate">
                          {d.oldVal}
                        </p>
                        <p className="text-[#36C98F] truncate">{d.newVal}</p>
                      </div>
                    </label>
                  );
                })}
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => onOpenChange(false)}>
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  disabled={applying || selected.size === 0}
                  onClick={applySelected}
                >
                  {applying ? "Applying..." : "Apply Selected"}
                </Button>
              </div>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
