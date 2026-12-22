"use client";

import React, { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import { X, AlertTriangle, Loader2, ExternalLink } from "lucide-react";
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
import { VideoThumbnail } from "./video-card";

interface MetadataPreview {
  youtubeVideoId: string;
  originalTitle: string;
  youtubeChannelName: string | null;
  thumbnailUrl: string;
  durationSeconds: number | null;
  durationAvailable: boolean;
}

export function AddVideoModal({
  open,
  onOpenChange,
  channels,
  categories,
  tags,
  onTagCreated,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  channels: ChannelItem[];
  categories: CategoryItem[];
  tags: TagItem[];
  onTagCreated: (tag: TagItem) => void;
  onSaved: (video: VideoItem) => void;
}) {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [fetching, setFetching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [duplicate, setDuplicate] = useState<{
    id: string;
    title: string;
  } | null>(null);
  const [preview, setPreview] = useState<MetadataPreview | null>(null);
  const [manualDuration, setManualDuration] = useState("");
  const [customTitle, setCustomTitle] = useState("");
  const [channelId, setChannelId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [tagIds, setTagIds] = useState<string[]>([]);
  const [savedVideo, setSavedVideo] = useState<VideoItem | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const reset = () => {
    abortRef.current?.abort();
    setUrl("");
    setFetching(false);
    setSaving(false);
    setError(null);
    setDuplicate(null);
    setPreview(null);
    setManualDuration("");
    setCustomTitle("");
    setChannelId("");
    setCategoryId("");
    setTagIds([]);
    setSavedVideo(null);
  };

  const handleClose = (nextOpen: boolean) => {
    if (!nextOpen) reset();
    onOpenChange(nextOpen);
  };

  const fetchPreview = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setDuplicate(null);
    setPreview(null);

    if (!url.trim()) {
      setError("Enter a YouTube URL.");
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setFetching(true);
    try {
      const res = await authFetch("/api/youtube/metadata", {
        method: "POST",
        body: JSON.stringify({ url: url.trim() }),
        signal: controller.signal,
      });
      const data = await res.json();
      if (res.status === 409 && data.duplicate) {
        setDuplicate(data.existingVideo);
        return;
      }
      if (!res.ok) {
        setError(data.error ?? "Unable to fetch video metadata.");
        return;
      }
      setPreview(data as MetadataPreview);
      if (data.durationSeconds) {
        setManualDuration(formatSecondsHMS(data.durationSeconds));
      } else {
        setManualDuration("");
      }
    } catch (err) {
      if ((err as { name?: string })?.name === "AbortError") return;
      setError("Network error while checking YouTube URL.");
    } finally {
      setFetching(false);
    }
  };

  const handleSave = async () => {
    if (!preview) return;
    setError(null);

    let durationSeconds = preview.durationSeconds ?? 0;
    if (manualDuration.trim()) {
      const parsed = parseTimeInput(manualDuration);
      if (parsed === null) {
        setError("Enter duration as MM:SS, HH:MM:SS, or seconds.");
        return;
      }
      durationSeconds = parsed;
    }

    setSaving(true);
    try {
      const res = await authFetch("/api/videos", {
        method: "POST",
        body: JSON.stringify({
          youtubeUrl: url.trim(),
          originalTitle: preview.originalTitle,
          customTitle: customTitle.trim() || null,
          youtubeChannelName: preview.youtubeChannelName,
          thumbnailUrl: preview.thumbnailUrl,
          durationSeconds,
          channelId: channelId || null,
          categoryId: categoryId || null,
          tagIds,
        }),
      });
      const data = await res.json();
      if (res.status === 409 && data.duplicate) {
        setDuplicate(data.existingVideo);
        setPreview(null);
        return;
      }
      if (!res.ok) {
        setError(data.error ?? "Failed to save video.");
        return;
      }
      const created: VideoItem = data.video;
      onSaved(created);
      setSavedVideo(created);
      toast.success("Video saved to Library.");
    } catch {
      setError("Failed to save video.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={handleClose}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/70 backdrop-blur-[1px]" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-xl max-h-[88vh] overflow-y-auto -translate-x-1/2 -translate-y-1/2 rounded-lg border border-[#2A3441] bg-[#151B23] p-6 focus:outline-none">
          <div className="flex items-center justify-between mb-5">
            <Dialog.Title className="text-base font-semibold text-[#E6EDF3]">
              Add YouTube Video
            </Dialog.Title>
            <button
              type="button"
              onClick={() => handleClose(false)}
              aria-label="Close modal"
              className="h-8 w-8 rounded-md flex items-center justify-center text-[#919EAD] hover:text-[#E6EDF3] hover:bg-[#1C2530] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {savedVideo ? (
            <div className="space-y-4">
              <div className="rounded-lg border border-[#36C98F]/30 bg-[#36C98F]/10 p-4">
                <p className="text-sm font-medium text-[#E6EDF3]">
                  {savedVideo.displayTitle}
                </p>
                <p className="mt-1 text-xs text-[#919EAD]">
                  Added to your Library.
                </p>
              </div>
              <div className="flex items-center justify-end gap-2">
                <Button variant="outline" onClick={() => handleClose(false)}>
                  Stay in Library
                </Button>
                <Button
                  variant="primary"
                  onClick={() => {
                    const id = savedVideo.id;
                    handleClose(false);
                    router.push(`/library/${id}`);
                  }}
                >
                  Open Workspace
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <form onSubmit={fetchPreview} className="space-y-2">
                <Label htmlFor="yt-url-input">YouTube URL</Label>
                <div className="flex gap-2">
                  <Input
                    id="yt-url-input"
                    value={url}
                    onChange={(e) => {
                      setUrl(e.target.value);
                      setError(null);
                      setDuplicate(null);
                    }}
                    placeholder="https://www.youtube.com/watch?v=..."
                    autoFocus
                  />
                  <Button type="submit" variant="secondary" disabled={fetching}>
                    {fetching ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Checking
                      </>
                    ) : (
                      "Preview"
                    )}
                  </Button>
                </div>
              </form>

              {error && (
                <div
                  role="alert"
                  className="rounded-md border border-[#F06C75]/35 bg-[#F06C75]/10 p-3 text-xs text-[#F06C75] flex items-start gap-2"
                >
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {duplicate && (
                <div className="rounded-md border border-[#E9B44C]/35 bg-[#E9B44C]/10 p-4 space-y-3">
                  <div className="flex items-start gap-2 text-sm text-[#E9B44C]">
                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-medium">Already in your Library</p>
                      <p className="mt-1 text-xs text-[#E6EDF3]">
                        {duplicate.title}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setDuplicate(null)}
                    >
                      Cancel
                    </Button>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => {
                        const targetId = duplicate.id;
                        handleClose(false);
                        router.push(`/library/${targetId}`);
                      }}
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Open Existing Video
                    </Button>
                  </div>
                </div>
              )}

              {preview && (
                <div className="space-y-4 pt-2 border-t border-[#2A3441]">
                  <div className="flex flex-col sm:flex-row gap-4">
                    <div className="w-full sm:w-44 shrink-0 rounded-md overflow-hidden">
                      <VideoThumbnail
                        src={preview.thumbnailUrl}
                        alt={preview.originalTitle}
                        durationSeconds={preview.durationSeconds ?? undefined}
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-sm font-semibold text-[#E6EDF3] leading-snug">
                        {preview.originalTitle}
                      </p>
                      <p className="text-xs text-[#919EAD]">
                        {preview.youtubeChannelName ||
                          "Unknown YouTube channel"}
                      </p>
                      <p className="text-xs font-mono text-[#6B7785]">
                        ID: {preview.youtubeVideoId}
                      </p>
                      {!preview.durationAvailable && (
                        <p className="text-xs text-[#E9B44C] pt-1">
                          Duration unavailable automatically. Enter it below if
                          known.
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="custom-title">
                        Custom Title (optional)
                      </Label>
                      <Input
                        id="custom-title"
                        maxLength={150}
                        value={customTitle}
                        onChange={(e) => setCustomTitle(e.target.value)}
                        placeholder="Override display title"
                      />
                    </div>
                    <div>
                      <Label htmlFor="video-duration">
                        Duration (HH:MM:SS)
                      </Label>
                      <Input
                        id="video-duration"
                        value={manualDuration}
                        onChange={(e) => setManualDuration(e.target.value)}
                        placeholder="00:45:00"
                        className="font-mono"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <Label>Channel (optional)</Label>
                      <SearchableSelect
                        value={channelId}
                        onChange={setChannelId}
                        placeholder="Select channel..."
                        emptyLabel="No channel"
                        ariaLabel="Channel"
                        options={channels.map((c) => ({
                          value: c.id,
                          label: c.name,
                          imageUrl: c.profileImageUrl,
                        }))}
                      />
                    </div>
                    <div>
                      <Label>Category (optional)</Label>
                      <SearchableSelect
                        value={categoryId}
                        onChange={setCategoryId}
                        placeholder="Uncategorized"
                        emptyLabel="Uncategorized"
                        ariaLabel="Category"
                        options={categories.map((c) => ({
                          value: c.id,
                          label: c.name,
                          color: c.color,
                        }))}
                      />
                    </div>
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

                  <div className="flex items-center justify-end gap-2 pt-2">
                    <Button
                      variant="outline"
                      onClick={() => handleClose(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      variant="primary"
                      onClick={handleSave}
                      disabled={saving}
                    >
                      {saving ? "Saving..." : "Save to Library"}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
