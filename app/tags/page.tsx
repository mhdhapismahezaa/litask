"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import * as Dialog from "@radix-ui/react-dialog";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import {
  Plus,
  Search,
  MoreVertical,
  Edit3,
  Trash2,
  Tag as TagIcon,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/src/components/app-shell";
import { useAuth } from "@/src/components/auth-provider";
import { authFetch } from "@/src/lib/supabase";
import { getTagPresetByBgOrId, TAG_COLOR_PRESETS } from "@/src/lib/domain";
import type { TagItem } from "@/src/lib/types";
import {
  Button,
  EmptyState,
  Input,
  Label,
  Skeleton,
} from "@/src/components/ui/primitives";
import { ConfirmDialog } from "@/src/components/confirm-dialog";

export default function TagsPage() {
  const { user } = useAuth();
  const [tags, setTags] = useState<TagItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TagItem | null>(null);
  const [name, setName] = useState("");
  const [color, setColor] = useState(TAG_COLOR_PRESETS[0].bg);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<TagItem | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await authFetch("/api/tags");
      if (!res.ok) throw new Error();
      setTags((await res.json()).tags ?? []);
    } catch {
      toast.error("Failed to load tags.");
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

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return tags;
    return tags.filter((t) => t.name.toLowerCase().includes(q));
  }, [tags, search]);

  const openCreate = () => {
    setEditing(null);
    setName("");
    setColor(TAG_COLOR_PRESETS[0].bg);
    setModalOpen(true);
  };

  const openEdit = (tag: TagItem) => {
    setEditing(tag);
    setName(tag.name);
    setColor(getTagPresetByBgOrId(tag.color).bg);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const res = await authFetch(
        editing ? `/api/tags/${editing.id}` : "/api/tags",
        {
          method: editing ? "PATCH" : "POST",
          body: JSON.stringify({ name: name.trim(), color }),
        },
      );
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Failed to save tag.");
        return;
      }
      toast.success(editing ? "Tag updated." : "Tag created.");
      setModalOpen(false);
      await load();
    } catch {
      toast.error("Failed to save tag.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      const res = await authFetch(`/api/tags/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error();
      toast.success("Tag deleted.");
      setDeleteTarget(null);
      await load();
    } catch {
      toast.error("Failed to delete tag.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="h-4 w-4 text-[#6B7785] absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tags..."
              aria-label="Search tags"
              className="pl-9"
            />
          </div>
          <Button variant="primary" size="sm" onClick={openCreate}>
            <Plus className="h-3.5 w-3.5" />
            Add Tag
          </Button>
        </div>

        {loading ? (
          <div className="flex flex-wrap gap-2.5">
            {[0, 1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-9 w-24 rounded-full" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<TagIcon className="h-6 w-6" />}
            title={search ? "No matching tags" : "No tags yet"}
            description="Create specific topic tags like React, HTML5, or Beginner."
          />
        ) : (
          /* Tag Chips layout explicitly requested by Litask spec */
          <div className="flex flex-wrap gap-2.5">
            {filtered.map((tag) => {
              const preset = getTagPresetByBgOrId(tag.color);
              return (
                <div
                  key={tag.id}
                  className="inline-flex items-center rounded-full pl-3.5 pr-1.5 py-1 text-xs font-medium transition-opacity hover:opacity-90"
                  style={{
                    backgroundColor: preset.bg,
                    color: preset.text,
                    border: `1px solid ${preset.border}`,
                  }}
                >
                  <Link
                    href={`/tags/${tag.id}`}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap focus-visible:outline-none focus-visible:underline"
                  >
                    <span>{tag.name}</span>
                    <span className="opacity-70 font-mono text-[11px] tabular-nums">
                      {tag.videoCount ?? 0}
                    </span>
                  </Link>
                  <DropdownMenu.Root>
                    <DropdownMenu.Trigger asChild>
                      <button
                        type="button"
                        aria-label={`Actions for tag ${tag.name}`}
                        className="ml-1 h-6 w-6 rounded-full flex items-center justify-center opacity-70 hover:opacity-100 hover:bg-black/20 cursor-pointer"
                      >
                        <MoreVertical className="h-3 w-3" />
                      </button>
                    </DropdownMenu.Trigger>
                    <DropdownMenu.Portal>
                      <DropdownMenu.Content
                        align="end"
                        className="z-50 min-w-[130px] rounded-md border border-[#2A3441] bg-[#1C2530] p-1 text-xs text-[#E6EDF3]"
                      >
                        <DropdownMenu.Item
                          onSelect={() => openEdit(tag)}
                          className="flex items-center gap-2 rounded px-2.5 py-2 hover:bg-[#2A3441] cursor-pointer outline-none"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit
                        </DropdownMenu.Item>
                        <DropdownMenu.Item
                          onSelect={() => setDeleteTarget(tag)}
                          className="flex items-center gap-2 rounded px-2.5 py-2 text-[#F06C75] hover:bg-[#F06C75]/15 cursor-pointer outline-none"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </DropdownMenu.Item>
                      </DropdownMenu.Content>
                    </DropdownMenu.Portal>
                  </DropdownMenu.Root>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Dialog.Root open={modalOpen} onOpenChange={setModalOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/70" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-lg border border-[#2A3441] bg-[#151B23] p-6 focus:outline-none">
            <div className="flex items-center justify-between mb-4">
              <Dialog.Title className="text-base font-semibold text-[#E6EDF3]">
                {editing ? "Edit Tag" : "Add Tag"}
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
                <Label htmlFor="tag-name">Tag Name</Label>
                <Input
                  id="tag-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="TypeScript"
                  autoFocus
                />
              </div>
              <div>
                <Label>Color Preset</Label>
                <div className="grid grid-cols-4 gap-2">
                  {TAG_COLOR_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setColor(preset.bg)}
                      className={`h-8 rounded-full text-xs font-medium cursor-pointer transition-all ${
                        color === preset.bg
                          ? "ring-2 ring-[#E6EDF3] ring-offset-2 ring-offset-[#151B23]"
                          : ""
                      }`}
                      style={{
                        backgroundColor: preset.bg,
                        color: preset.text,
                        border: `1px solid ${preset.border}`,
                      }}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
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
        title="Delete tag?"
        description={`Deleting "${deleteTarget?.name ?? ""}" removes it from all videos without deleting the videos themselves.`}
        loading={saving}
        onConfirm={handleDelete}
      />
    </AppShell>
  );
}
