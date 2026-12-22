"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import * as Dialog from "@radix-ui/react-dialog";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import {
  Plus,
  MoreVertical,
  Edit3,
  Trash2,
  Tv,
  LayoutGrid,
  List,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/src/components/app-shell";
import { useAuth } from "@/src/components/auth-provider";
import { authFetch } from "@/src/lib/supabase";
import { useLitaskStore } from "@/src/lib/store";
import { useIsMobile } from "@/hooks/use-mobile";
import type { ChannelItem } from "@/src/lib/types";
import {
  Button,
  EmptyState,
  Input,
  Label,
  Skeleton,
} from "@/src/components/ui/primitives";
import { ConfirmDialog } from "@/src/components/confirm-dialog";

export default function ChannelsPage() {
  const { user } = useAuth();
  const isMobile = useIsMobile();
  const storedView = useLitaskStore((s) => s.channelView);
  const setStoredView = useLitaskStore((s) => s.setChannelView);
  const view = storedView ?? (isMobile ? "list" : "grid");

  const [channels, setChannels] = useState<ChannelItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ChannelItem | null>(null);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ChannelItem | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await authFetch("/api/channels");
      if (!res.ok) throw new Error();
      setChannels((await res.json()).channels ?? []);
    } catch {
      toast.error("Failed to load channels.");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      void load();
    });
    return () => cancelAnimationFrame(id);
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setName("");
    setUrl("");
    setImageUrl("");
    setModalOpen(true);
  };

  const openEdit = (ch: ChannelItem) => {
    setEditing(ch);
    setName(ch.name);
    setUrl(ch.url);
    setImageUrl(ch.profileImageUrl ?? "");
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !url.trim()) return;
    setSaving(true);
    try {
      const res = await authFetch(
        editing ? `/api/channels/${editing.id}` : "/api/channels",
        {
          method: editing ? "PATCH" : "POST",
          body: JSON.stringify({
            name: name.trim(),
            url: url.trim(),
            profileImageUrl: imageUrl.trim() || null,
          }),
        },
      );
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Failed to save channel.");
        return;
      }
      toast.success(editing ? "Channel updated." : "Channel created.");
      setModalOpen(false);
      await load();
    } catch {
      toast.error("Failed to save channel.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      const res = await authFetch(`/api/channels/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error();
      toast.success("Channel deleted. Linked videos remain in your Library.");
      setDeleteTarget(null);
      await load();
    } catch {
      toast.error("Failed to delete channel.");
    } finally {
      setSaving(false);
    }
  };

  const toggleView = async (next: "grid" | "list") => {
    setStoredView(next);
    try {
      await authFetch("/api/preferences", {
        method: "PATCH",
        body: JSON.stringify({ channelView: next }),
      });
    } catch {
      // Stored locally
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex items-center justify-end gap-2">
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
          <Button variant="primary" size="sm" onClick={openCreate}>
            <Plus className="h-3.5 w-3.5" />
            New Channel
          </Button>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-24" />
            ))}
          </div>
        ) : channels.length === 0 ? (
          <EmptyState
            icon={<Tv className="h-6 w-6" />}
            title="No channels yet"
            description="Add YouTube channels manually to organize videos by creator or educator."
          />
        ) : (
          <div
            className={
              view === "grid"
                ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"
                : "space-y-2.5"
            }
          >
            {channels.map((ch) => (
              <div
                key={ch.id}
                className="relative rounded-lg border border-[#2A3441] bg-[#151B23] hover:border-[#3B4859] transition-colors"
              >
                <Link
                  href={`/channels/${ch.id}`}
                  className="flex items-center gap-3 p-4 pr-11 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#36C98F] rounded-lg"
                >
                  {ch.profileImageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={ch.profileImageUrl}
                      alt={ch.name}
                      referrerPolicy="no-referrer"
                      className="h-10 w-10 rounded-full object-cover bg-[#1C2530] shrink-0"
                    />
                  ) : (
                    <div className="h-10 w-10 rounded-full bg-[#1C2530] text-[#919EAD] flex items-center justify-center text-sm font-semibold shrink-0">
                      {ch.name.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <h2 className="text-sm font-semibold text-[#E6EDF3] truncate">
                      {ch.name}
                    </h2>
                    <p className="text-xs text-[#919EAD] tabular-nums mt-0.5">
                      {ch.videoCount ?? 0} video
                      {(ch.videoCount ?? 0) === 1 ? "" : "s"}
                    </p>
                  </div>
                </Link>
                <div className="absolute top-3 right-2.5">
                  <DropdownMenu.Root>
                    <DropdownMenu.Trigger asChild>
                      <button
                        type="button"
                        aria-label={`Actions for ${ch.name}`}
                        className="h-8 w-8 rounded flex items-center justify-center text-[#919EAD] hover:text-[#E6EDF3] hover:bg-[#1C2530] cursor-pointer"
                      >
                        <MoreVertical className="h-4 w-4" />
                      </button>
                    </DropdownMenu.Trigger>
                    <DropdownMenu.Portal>
                      <DropdownMenu.Content
                        align="end"
                        className="z-50 min-w-[140px] rounded-md border border-[#2A3441] bg-[#1C2530] p-1 text-xs text-[#E6EDF3]"
                      >
                        <DropdownMenu.Item
                          onSelect={() => openEdit(ch)}
                          className="flex items-center gap-2 rounded px-2.5 py-2 hover:bg-[#2A3441] cursor-pointer outline-none"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit
                        </DropdownMenu.Item>
                        <DropdownMenu.Item
                          onSelect={() => setDeleteTarget(ch)}
                          className="flex items-center gap-2 rounded px-2.5 py-2 text-[#F06C75] hover:bg-[#F06C75]/15 cursor-pointer outline-none"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </DropdownMenu.Item>
                      </DropdownMenu.Content>
                    </DropdownMenu.Portal>
                  </DropdownMenu.Root>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Dialog.Root open={modalOpen} onOpenChange={setModalOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/70" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-lg border border-[#2A3441] bg-[#151B23] p-6 focus:outline-none">
            <div className="flex items-center justify-between mb-4">
              <Dialog.Title className="text-base font-semibold text-[#E6EDF3]">
                {editing ? "Edit Channel" : "New Channel"}
              </Dialog.Title>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close"
                className="h-8 w-8 rounded flex items-center justify-center text-[#919EAD] hover:bg-[#1C2530] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="ch-name">Channel Name</Label>
                <Input
                  id="ch-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="MIT OpenCourseWare"
                  autoFocus
                />
              </div>
              <div>
                <Label htmlFor="ch-url">Channel URL</Label>
                <Input
                  id="ch-url"
                  type="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://www.youtube.com/@mitocw"
                />
              </div>
              <div>
                <Label htmlFor="ch-img">Profile Image URL (optional)</Label>
                <Input
                  id="ch-img"
                  type="url"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://..."
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" disabled={saving}>
                  {saving ? "Saving..." : editing ? "Save" : "Create"}
                </Button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Delete channel?"
        description={`Deleting "${deleteTarget?.name ?? ""}" will not delete any videos. Their channel link will simply be cleared.`}
        loading={saving}
        onConfirm={handleDelete}
      />
    </AppShell>
  );
}
