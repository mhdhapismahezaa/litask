"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/src/components/app-shell";
import { useAuth } from "@/src/components/auth-provider";
import { authFetch } from "@/src/lib/supabase";
import { isSafeHttpUrl } from "@/src/lib/sanitize";
import type { ChannelItem, VideoItem } from "@/src/lib/types";
import { Skeleton } from "@/src/components/ui/primitives";
import { CollectionVideoView } from "@/src/components/collection-video-view";

export default function ChannelDetailPage() {
  const { channelId } = useParams<{ channelId: string }>();
  const { user } = useAuth();
  const [channel, setChannel] = useState<ChannelItem | null>(null);
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const load = useCallback(async () => {
    if (!user || !channelId) return;
    setLoading(true);
    try {
      const res = await authFetch(`/api/channels/${channelId}`);
      if (res.status === 404 || res.status === 400) {
        setNotFound(true);
        return;
      }
      if (!res.ok) throw new Error();
      const data = await res.json();
      setChannel(data.channel);
      setVideos(data.videos ?? []);
    } catch {
      toast.error("Failed to load channel.");
    } finally {
      setLoading(false);
    }
  }, [user, channelId]);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      void load();
    });
    return () => cancelAnimationFrame(id);
  }, [load]);

  return (
    <AppShell>
      <div className="space-y-6">
        <Link
          href="/channels"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#919EAD] hover:text-[#E6EDF3]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Channels
        </Link>

        {loading ? (
          <Skeleton className="h-24 w-full" />
        ) : notFound || !channel ? (
          <p className="text-sm text-[#919EAD] py-12">Channel not found.</p>
        ) : (
          <>
            <div className="flex items-center gap-4">
              {channel.profileImageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={channel.profileImageUrl}
                  alt={channel.name}
                  referrerPolicy="no-referrer"
                  className="h-12 w-12 rounded-full object-cover bg-[#1C2530] shrink-0"
                />
              ) : (
                <div className="h-12 w-12 rounded-full bg-[#1C2530] text-[#E6EDF3] flex items-center justify-center font-semibold shrink-0">
                  {channel.name.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <h1 className="text-xl font-semibold text-[#E6EDF3] truncate">
                  {channel.name}
                </h1>
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#919EAD] mt-0.5">
                  <span className="tabular-nums">
                    {videos.length} video{videos.length === 1 ? "" : "s"}
                  </span>
                  {isSafeHttpUrl(channel.url) && (
                    <>
                      <span aria-hidden="true">·</span>
                      <a
                        href={channel.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#36C98F] hover:underline"
                      >
                        Visit channel
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </>
                  )}
                </div>
              </div>
            </div>
            <CollectionVideoView
              videos={videos}
              emptyTitle="No videos linked to this channel"
              emptyDescription="Link videos to this channel when adding or editing them."
              onChanged={load}
            />
          </>
        )}
      </div>
    </AppShell>
  );
}
