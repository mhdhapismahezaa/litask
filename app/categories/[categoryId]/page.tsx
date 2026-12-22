"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/src/components/app-shell";
import { useAuth } from "@/src/components/auth-provider";
import { authFetch } from "@/src/lib/supabase";
import type { CategoryItem, VideoItem } from "@/src/lib/types";
import { Skeleton } from "@/src/components/ui/primitives";
import { CollectionVideoView } from "@/src/components/collection-video-view";

export default function CategoryDetailPage() {
  const { categoryId } = useParams<{ categoryId: string }>();
  const { user } = useAuth();
  const [category, setCategory] = useState<CategoryItem | null>(null);
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const load = useCallback(async () => {
    if (!user || !categoryId) return;
    setLoading(true);
    try {
      const res = await authFetch(`/api/categories/${categoryId}`);
      if (res.status === 404 || res.status === 400) {
        setNotFound(true);
        return;
      }
      if (!res.ok) throw new Error();
      const data = await res.json();
      setCategory(data.category);
      setVideos(data.videos ?? []);
    } catch {
      toast.error("Failed to load category.");
    } finally {
      setLoading(false);
    }
  }, [user, categoryId]);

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
          href="/categories"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#919EAD] hover:text-[#E6EDF3]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Categories
        </Link>

        {loading ? (
          <Skeleton className="h-24 w-full" />
        ) : notFound || !category ? (
          <p className="text-sm text-[#919EAD] py-12">Category not found.</p>
        ) : (
          <>
            <div className="flex items-center gap-3">
              <span
                className="h-3.5 w-3.5 rounded-full shrink-0"
                style={{ backgroundColor: category.color }}
              />
              <div>
                <h1 className="text-xl font-semibold text-[#E6EDF3]">
                  {category.name}
                </h1>
                <p className="text-xs text-[#919EAD] tabular-nums">
                  {videos.length} video{videos.length === 1 ? "" : "s"}
                </p>
              </div>
            </div>
            <CollectionVideoView
              videos={videos}
              emptyTitle="No videos in this category"
              emptyDescription="Assign videos to this category from My Library or a Video Workspace."
              onChanged={load}
            />
          </>
        )}
      </div>
    </AppShell>
  );
}
