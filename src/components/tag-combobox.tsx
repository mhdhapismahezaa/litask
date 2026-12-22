"use client";

import React, { useMemo, useRef, useState } from "react";
import { X, Plus, AlertTriangle } from "lucide-react";
import {
  cleanDisplayLabel,
  getTagPresetByBgOrId,
  normalizeLabel,
  TAG_COLOR_PRESETS,
} from "@/src/lib/domain";
import type { TagItem } from "@/src/lib/types";
import { authFetch } from "@/src/lib/supabase";
import { toast } from "sonner";

export function TagCombobox({
  allTags,
  selectedIds,
  onChange,
  onTagCreated,
}: {
  allTags: TagItem[];
  selectedIds: string[];
  onChange: (nextIds: string[]) => void;
  onTagCreated: (tag: TagItem) => void;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const selectedTags = useMemo(
    () =>
      selectedIds
        .map((id) => allTags.find((t) => t.id === id))
        .filter((t): t is TagItem => Boolean(t)),
    [allTags, selectedIds],
  );

  const normalizedQuery = normalizeLabel(query);
  const filtered = useMemo(() => {
    return allTags.filter(
      (t) =>
        !selectedIds.includes(t.id) &&
        (!normalizedQuery || normalizeLabel(t.name).includes(normalizedQuery)),
    );
  }, [allTags, selectedIds, normalizedQuery]);

  const exactMatch = useMemo(
    () =>
      normalizedQuery
        ? (allTags.find((t) => normalizeLabel(t.name) === normalizedQuery) ??
          null)
        : null,
    [allTags, normalizedQuery],
  );

  const selectTag = (id: string) => {
    if (!selectedIds.includes(id)) {
      onChange([...selectedIds, id]);
    }
    setQuery("");
    inputRef.current?.focus();
  };

  const removeTag = (id: string) => {
    onChange(selectedIds.filter((tid) => tid !== id));
  };

  const createOrSelectTag = async () => {
    const cleanName = cleanDisplayLabel(query);
    if (!cleanName) return;

    if (exactMatch) {
      selectTag(exactMatch.id);
      return;
    }

    setCreating(true);
    try {
      const preset =
        TAG_COLOR_PRESETS[allTags.length % TAG_COLOR_PRESETS.length];
      const res = await authFetch("/api/tags", {
        method: "POST",
        body: JSON.stringify({
          name: cleanName,
          color: preset.bg,
          returnExistingIfMatch: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Failed to create tag.");
        return;
      }
      const created: TagItem = data.tag;
      if (!allTags.some((t) => t.id === created.id)) {
        onTagCreated(created);
      }
      selectTag(created.id);
    } catch {
      toast.error("Failed to create tag.");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="relative">
      <div
        className="min-h-9 w-full rounded-md border border-[#2A3441] bg-[#0D1117] px-2 py-1.5 flex flex-wrap items-center gap-1.5 focus-within:ring-2 focus-within:ring-[#36C98F] focus-within:border-[#36C98F]"
        onClick={() => inputRef.current?.focus()}
      >
        {selectedTags.map((tag) => {
          const preset = getTagPresetByBgOrId(tag.color);
          return (
            <span
              key={tag.id}
              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium"
              style={{
                backgroundColor: preset.bg,
                color: preset.text,
                border: `1px solid ${preset.border}`,
              }}
            >
              <span>{tag.name}</span>
              <button
                type="button"
                aria-label={`Remove tag ${tag.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  removeTag(tag.id);
                }}
                className="hover:opacity-80 cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          );
        })}
        <input
          ref={inputRef}
          type="text"
          value={query}
          disabled={creating}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onKeyDown={async (e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              await createOrSelectTag();
            } else if (
              e.key === "Backspace" &&
              !query &&
              selectedIds.length > 0
            ) {
              removeTag(selectedIds[selectedIds.length - 1]);
            } else if (e.key === "Escape") {
              setOpen(false);
            }
          }}
          placeholder={
            selectedTags.length === 0
              ? "Search or create tags..."
              : "Add tag..."
          }
          aria-label="Tags"
          className="flex-1 min-w-[120px] bg-transparent text-sm text-[#E6EDF3] placeholder:text-[#6B7785] outline-none"
        />
      </div>

      {open && (filtered.length > 0 || (normalizedQuery && !exactMatch)) && (
        <div
          role="listbox"
          aria-label="Tag suggestions"
          className="absolute z-40 mt-1 w-full rounded-md border border-[#2A3441] bg-[#1C2530] p-1 max-h-48 overflow-y-auto"
        >
          {filtered.map((tag) => {
            const preset = getTagPresetByBgOrId(tag.color);
            return (
              <button
                key={tag.id}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  selectTag(tag.id);
                }}
                className="w-full px-2.5 py-1.5 rounded text-xs text-left flex items-center gap-2 hover:bg-[#2A3441] cursor-pointer text-[#E6EDF3]"
              >
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: preset.text }}
                />
                <span className="truncate">{tag.name}</span>
              </button>
            );
          })}
          {normalizedQuery && !exactMatch && (
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                createOrSelectTag();
              }}
              className="w-full px-2.5 py-1.5 rounded text-xs text-left flex items-center gap-2 text-[#36C98F] hover:bg-[#2A3441] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" />
              <span>Create tag &ldquo;{cleanDisplayLabel(query)}&rdquo;</span>
            </button>
          )}
        </div>
      )}

      {selectedIds.length > 10 && (
        <p className="mt-1.5 flex items-center gap-1.5 text-xs text-[#E9B44C]">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          <span>
            More than 10 tags selected. Keeping tags concise improves filtering.
          </span>
        </p>
      )}
    </div>
  );
}
