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
  Folder,
  LayoutGrid,
  List,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/src/components/app-shell";
import { useAuth } from "@/src/components/auth-provider";
import { authFetch } from "@/src/lib/supabase";
import { CATEGORY_COLOR_PRESETS } from "@/src/lib/domain";
import { useLitaskStore } from "@/src/lib/store";
import { useIsMobile } from "@/hooks/use-mobile";
import type { CategoryItem } from "@/src/lib/types";
import {
  Button,
  EmptyState,
  Input,
  Label,
  Skeleton,
} from "@/src/components/ui/primitives";
import { ConfirmDialog } from "@/src/components/confirm-dialog";

export default function CategoriesPage() {
  const { user } = useAuth();
  const isMobile = useIsMobile();
  const storedView = useLitaskStore((s) => s.categoryView);
  const setStoredView = useLitaskStore((s) => s.setCategoryView);
  const view = storedView ?? (isMobile ? "list" : "grid");

  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CategoryItem | null>(null);
  const [name, setName] = useState("");
  const [color, setColor] = useState(CATEGORY_COLOR_PRESETS[0]);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CategoryItem | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await authFetch("/api/categories");
      if (!res.ok) throw new Error();
      setCategories((await res.json()).categories ?? []);
    } catch {
      toast.error("Failed to load categories.");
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
    setColor(CATEGORY_COLOR_PRESETS[0]);
    setModalOpen(true);
  };

  const openEdit = (cat: CategoryItem) => {
    setEditing(cat);
    setName(cat.name);
    setColor(cat.color);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const res = await authFetch(
        editing ? `/api/categories/${editing.id}` : "/api/categories",
        {
          method: editing ? "PATCH" : "POST",
          body: JSON.stringify({ name: name.trim(), color }),
        },
      );
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Failed to save category.");
        return;
      }
      toast.success(editing ? "Category updated." : "Category created.");
      setModalOpen(false);
      await load();
    } catch {
      toast.error("Failed to save category.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      const res = await authFetch(`/api/categories/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error();
      toast.success("Category deleted. Videos moved to Uncategorized.");
      setDeleteTarget(null);
      await load();
    } catch {
      toast.error("Failed to delete category.");
    } finally {
      setSaving(false);
    }
  };

  const toggleView = async (next: "grid" | "list") => {
    setStoredView(next);
    try {
      await authFetch("/api/preferences", {
        method: "PATCH",
        body: JSON.stringify({ categoryView: next }),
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
            New Category
          </Button>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-24" />
            ))}
          </div>
        ) : categories.length === 0 ? (
          <EmptyState
            icon={<Folder className="h-6 w-6" />}
            title="No categories yet"
            description="Create broad categories like Programming, Design, or Mathematics to group your library."
          />
        ) : (
          <div
            className={
              view === "grid"
                ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"
                : "space-y-2.5"
            }
          >
            {categories.map((cat) => (
              <div
                key={cat.id}
                className="relative rounded-lg border border-[#2A3441] bg-[#151B23] hover:border-[#3B4859] transition-colors"
              >
                <Link
                  href={`/categories/${cat.id}`}
                  className="block p-4 pr-11 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#36C98F] rounded-lg"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-3 w-3 rounded-full shrink-0"
                      style={{ backgroundColor: cat.color }}
                      aria-hidden="true"
                    />
                    <h2 className="text-sm font-semibold text-[#E6EDF3] truncate">
                      {cat.name}
                    </h2>
                  </div>
                  <p className="mt-2 text-xs text-[#919EAD] tabular-nums">
                    {cat.videoCount ?? 0} video
                    {(cat.videoCount ?? 0) === 1 ? "" : "s"}
                  </p>
                </Link>
                <div className="absolute top-3 right-2.5">
                  <DropdownMenu.Root>
                    <DropdownMenu.Trigger asChild>
                      <button
                        type="button"
                        aria-label={`Actions for ${cat.name}`}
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
                          onSelect={() => openEdit(cat)}
                          className="flex items-center gap-2 rounded px-2.5 py-2 hover:bg-[#2A3441] cursor-pointer outline-none"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit
                        </DropdownMenu.Item>
                        <DropdownMenu.Item
                          onSelect={() => setDeleteTarget(cat)}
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
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-lg border border-[#2A3441] bg-[#151B23] p-6 focus:outline-none">
            <div className="flex items-center justify-between mb-4">
              <Dialog.Title className="text-base font-semibold text-[#E6EDF3]">
                {editing ? "Edit Category" : "New Category"}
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
                <Label htmlFor="cat-name">Category Name</Label>
                <Input
                  id="cat-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Programming"
                  autoFocus
                />
              </div>
              <div>
                <Label>Identity Color</Label>
                <div className="flex flex-wrap gap-2">
                  {CATEGORY_COLOR_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      aria-label={`Color ${preset}`}
                      onClick={() => setColor(preset)}
                      className={`h-7 w-7 rounded-full cursor-pointer transition-transform ${
                        color === preset
                          ? "ring-2 ring-[#E6EDF3] ring-offset-2 ring-offset-[#151B23]"
                          : ""
                      }`}
                      style={{ backgroundColor: preset }}
                    />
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
        title="Delete category?"
        description={`Videos in "${deleteTarget?.name ?? ""}" will not be deleted. They will become Uncategorized.`}
        loading={saving}
        onConfirm={handleDelete}
      />
    </AppShell>
  );
}
