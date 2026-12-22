"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/src/components/app-shell";
import { useAuth } from "@/src/components/auth-provider";
import { authFetch } from "@/src/lib/supabase";
import { getTagPresetByBgOrId } from "@/src/lib/domain";
import type { TagItem, VideoItem } from "@/src/lib/types";
import { Skeleton } from "@/src/components/ui/primitives";
import { CollectionVideoView } from "@/src/components/collection-video-view";

export default function TagDetailPage() {
  const { tagId } = useParams<{ tagId: string }>();
  const { user } = useAuth();
  const [tag, setTag] = useState<TagItem | null>(null);
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const load = useCallback(async () => {
    if (!user || !tagId) return;
    setLoading(true);
    try {
      const res = await authFetch(`/api/tags/${tagId}`);
      if (res.status === 404 || res.status === 400) {
        setNotFound(true);
        return;
      }
      if (!res.ok) throw new Error();
      const data = await res.json();
      setTag(data.tag);
      setVideos(data.videos ?? []);
    } catch {
      toast.error("Failed to load tag.");
    } finally {
      setLoading(false);
    }
  }, [user, tagId]);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      void load();
    });
    return () => cancelAnimationFrame(id);
  }, [load]);

  const preset = getTagPresetByBgOrId(tag?.color);

  return (
    <AppShell>
      <div className="space-y-6">
        <Link
          href="/tags"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#919EAD] hover:text-[#E6EDF3]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Tags
        </Link>

        {loading ? (
          <Skeleton className="h-24 w-full" />
        ) : notFound || !tag ? (
          <p className="text-sm text-[#919EAD] py-12">Tag not found.</p>
        ) : (
          <>
            <div className="flex items-center gap-3">
              <span
                className="rounded-full px-3.5 py-1 text-sm font-medium"
                style={{
                  backgroundColor: preset.bg,
                  color: preset.text,
                  border: `1px solid ${preset.border}`,
                }}
              >
                {tag.name}
              </span>
              <span className="text-xs text-[#919EAD] tabular-nums">
                {videos.length} video{videos.length === 1 ? "" : "s"}
              </span>
            </div>
            <CollectionVideoView
              videos={videos}
              emptyTitle="No videos with this tag"
              emptyDescription="Apply this tag to videos from My Library or a Video Workspace."
              onChanged={load}
            />
          </>
        )}
      </div>
    </AppShell>
  );
}
