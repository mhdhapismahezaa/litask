"use client";

import React, { useState } from "react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import * as Dialog from "@radix-ui/react-dialog";
import {
  Plus,
  GripVertical,
  Play,
  Edit3,
  Trash2,
  StickyNote,
  AlertTriangle,
  CheckCircle2,
  Circle,
  Clock,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  formatSecondsHMS,
  parseTimeInput,
  validateTimestampRange,
  type TimestampClassification,
  type TimestampStatus,
} from "@/src/lib/domain";
import type { TimestampItem } from "@/src/lib/types";
import { authFetch } from "@/src/lib/supabase";
import {
  Button,
  ClassificationLabel,
  Input,
  Label,
  Textarea,
} from "./ui/primitives";
import { ConfirmDialog } from "./confirm-dialog";
import { cn } from "@/lib/utils";

function SortableTimestampRow({
  ts,
  active,
  onSeek,
  onCycleStatus,
  onEdit,
  onOpenNotes,
  onDelete,
}: {
  ts: TimestampItem;
  active: boolean;
  onSeek: (ts: TimestampItem) => void;
  onCycleStatus: (ts: TimestampItem) => void;
  onEdit: (ts: TimestampItem) => void;
  onOpenNotes: (ts: TimestampItem) => void;
  onDelete: (ts: TimestampItem) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: ts.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const StatusIcon =
    ts.status === "completed"
      ? CheckCircle2
      : ts.status === "in_progress"
        ? Clock
        : Circle;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "group rounded-md border p-3 transition-colors",
        active
          ? "border-[#36C98F] bg-[#1C2530]"
          : "border-[#2A3441] bg-[#151B23] hover:border-[#3B4859]",
        isDragging && "opacity-70 z-20",
      )}
    >
      <div className="flex items-start gap-2">
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label={`Reorder ${ts.title}`}
          className="mt-0.5 text-[#6B7785] hover:text-[#E6EDF3] cursor-grab active:cursor-grabbing shrink-0"
        >
          <GripVertical className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => onCycleStatus(ts)}
          title={`Status: ${ts.status.replace("_", " ")} (click to change)`}
          aria-label={`Toggle status for ${ts.title}`}
          className={cn(
            "mt-0.5 shrink-0 cursor-pointer",
            ts.status === "completed"
              ? "text-[#36C98F]"
              : ts.status === "in_progress"
                ? "text-[#E9B44C]"
                : "text-[#6B7785] hover:text-[#919EAD]",
          )}
        >
          <StatusIcon className="h-4 w-4" />
        </button>

        <div className="flex-1 min-w-0">
          <button
            type="button"
            onClick={() => onSeek(ts)}
            className="w-full text-left cursor-pointer focus-visible:outline-none"
          >
            <div className="flex items-center gap-2 text-[11px] font-mono text-[#919EAD] tabular-nums">
              <span>{formatSecondsHMS(ts.startSeconds)}</span>
              <span aria-hidden="true">–</span>
              <span>{formatSecondsHMS(ts.endSeconds)}</span>
            </div>
            <p className="mt-0.5 text-sm font-medium text-[#E6EDF3] leading-snug break-words">
              {ts.title}
            </p>
            {ts.description && (
              <p className="mt-0.5 text-xs text-[#919EAD] line-clamp-2">
                {ts.description}
              </p>
            )}
          </button>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ClassificationLabel classification={ts.classification} />
              {ts.isOutOfRange && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#F06C75]">
                  <AlertTriangle className="h-3 w-3" />
                  Out of Range
                </span>
              )}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onSeek(ts)}
                aria-label={`Play ${ts.title}`}
                className="h-7 w-7 rounded flex items-center justify-center text-[#919EAD] hover:text-[#36C98F] hover:bg-[#0D1117] cursor-pointer"
              >
                <Play className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onOpenNotes(ts)}
                aria-label={`Notes for ${ts.title}`}
                className={cn(
                  "h-7 w-7 rounded flex items-center justify-center hover:bg-[#0D1117] cursor-pointer",
                  ts.hasNotes
                    ? "text-[#36C98F]"
                    : "text-[#919EAD] hover:text-[#E6EDF3]",
                )}
              >
                <StickyNote className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onEdit(ts)}
                aria-label={`Edit ${ts.title}`}
                className="h-7 w-7 rounded flex items-center justify-center text-[#919EAD] hover:text-[#E6EDF3] hover:bg-[#0D1117] cursor-pointer"
              >
                <Edit3 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onDelete(ts)}
                aria-label={`Delete ${ts.title}`}
                className="h-7 w-7 rounded flex items-center justify-center text-[#919EAD] hover:text-[#F06C75] hover:bg-[#F06C75]/10 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function TimestampManager({
  videoId,
  videoDurationSeconds,
  timestamps,
  activeTimestampId,
  learningDayId,
  getCurrentPlayerTime,
  onSelectSeek,
  onOpenTimestampNotes,
  onChange,
}: {
  videoId: string;
  videoDurationSeconds: number;
  timestamps: TimestampItem[];
  activeTimestampId: string | null;
  learningDayId?: string | null;
  getCurrentPlayerTime: () => number;
  onSelectSeek: (ts: TimestampItem) => void;
  onOpenTimestampNotes: (ts: TimestampItem) => void;
  onChange: (next: TimestampItem[]) => void;
}) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<TimestampItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TimestampItem | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [title, setTitle] = useState("");
  const [startStr, setStartStr] = useState("00:00:00");
  const [endStr, setEndStr] = useState("00:01:00");
  const [description, setDescription] = useState("");
  const [classification, setClassification] =
    useState<TimestampClassification>("must_watch");
  const [status, setStatus] = useState<TimestampStatus>("not_started");
  const [formError, setFormError] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const openCreate = () => {
    const cur = getCurrentPlayerTime();
    setEditing(null);
    setTitle("");
    setStartStr(formatSecondsHMS(cur));
    const suggestedEnd =
      videoDurationSeconds > 0
        ? Math.min(videoDurationSeconds, cur + 60)
        : cur + 60;
    setEndStr(formatSecondsHMS(Math.max(cur + 1, suggestedEnd)));
    setDescription("");
    setClassification("must_watch");
    setStatus("not_started");
    setFormError(null);
    setDialogOpen(true);
  };

  const openEdit = (ts: TimestampItem) => {
    setEditing(ts);
    setTitle(ts.title);
    setStartStr(formatSecondsHMS(ts.startSeconds));
    setEndStr(formatSecondsHMS(ts.endSeconds));
    setDescription(ts.description ?? "");
    setClassification(ts.classification);
    setStatus(ts.status);
    setFormError(null);
    setDialogOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const startSec = parseTimeInput(startStr);
    const endSec = parseTimeInput(endStr);
    if (!title.trim()) {
      setFormError("Title is required.");
      return;
    }
    if (startSec === null || endSec === null) {
      setFormError("Use MM:SS, HH:MM:SS, or seconds format.");
      return;
    }
    const check = validateTimestampRange(
      startSec,
      endSec,
      videoDurationSeconds,
    );
    if (!check.valid) {
      setFormError(check.error ?? "Invalid time range.");
      return;
    }

    setSubmitting(true);
    try {
      if (editing) {
        const res = await authFetch(`/api/timestamps/${editing.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            title: title.trim(),
            description: description.trim() || null,
            startSeconds: startSec,
            endSeconds: endSec,
            classification,
            status,
            ...(learningDayId ? { learningDayId } : {}),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setFormError(data.error ?? "Failed to update timestamp.");
          return;
        }
        onChange(
          timestamps.map((t) =>
            t.id === editing.id
              ? { ...t, ...data.timestamp, hasNotes: t.hasNotes }
              : t,
          ),
        );
        toast.success("Timestamp updated.");
      } else {
        const res = await authFetch(`/api/videos/${videoId}/timestamps`, {
          method: "POST",
          body: JSON.stringify({
            title: title.trim(),
            description: description.trim() || null,
            startSeconds: startSec,
            endSeconds: endSec,
            classification,
            status,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setFormError(data.error ?? "Failed to create timestamp.");
          return;
        }
        onChange([...timestamps, { ...data.timestamp, hasNotes: false }]);
        toast.success("Timestamp added.");
      }
      setDialogOpen(false);
    } catch {
      setFormError("Network error while saving timestamp.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCycleStatus = async (ts: TimestampItem) => {
    const next: TimestampStatus =
      ts.status === "not_started"
        ? "in_progress"
        : ts.status === "in_progress"
          ? "completed"
          : "not_started";
    const prevList = timestamps;
    onChange(
      timestamps.map((t) => (t.id === ts.id ? { ...t, status: next } : t)),
    );
    try {
      const res = await authFetch(`/api/timestamps/${ts.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          status: next,
          ...(learningDayId ? { learningDayId } : {}),
        }),
      });
      if (!res.ok) throw new Error();
    } catch {
      onChange(prevList);
      toast.error("Failed to update timestamp status.");
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      const res = await authFetch(`/api/timestamps/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error();
      onChange(timestamps.filter((t) => t.id !== deleteTarget.id));
      toast.success("Timestamp deleted.");
      setDeleteTarget(null);
    } catch {
      toast.error("Failed to delete timestamp.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = timestamps.findIndex((t) => t.id === active.id);
    const newIndex = timestamps.findIndex((t) => t.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;

    const reordered = arrayMove(timestamps, oldIndex, newIndex);
    const prev = timestamps;
    onChange(reordered);

    try {
      const res = await authFetch(`/api/videos/${videoId}/timestamps/reorder`, {
        method: "PATCH",
        body: JSON.stringify({ orderedIds: reordered.map((t) => t.id) }),
      });
      if (!res.ok) throw new Error();
    } catch {
      onChange(prev);
      toast.error("Failed to save timestamp order.");
    }
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#2A3441] shrink-0">
        <div>
          <h2 className="text-sm font-semibold text-[#E6EDF3]">
            Timestamps ({timestamps.length})
          </h2>
        </div>
        <Button variant="primary" size="sm" onClick={openCreate}>
          <Plus className="h-3.5 w-3.5" />
          Add
        </Button>
      </div>

      {/* Independent scroll container preserving scroll position when items are clicked */}
      <div className="flex-1 overflow-y-auto pt-3 space-y-2.5 pr-0.5">
        {timestamps.length === 0 ? (
          <div className="rounded-md border border-dashed border-[#2A3441] p-6 text-center text-xs text-[#919EAD]">
            No timestamps yet. Mark key segments to decide what to watch or
            skip.
          </div>
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={timestamps.map((t) => t.id)}
              strategy={verticalListSortingStrategy}
            >
              {timestamps.map((ts) => (
                <SortableTimestampRow
                  key={ts.id}
                  ts={ts}
                  active={ts.id === activeTimestampId}
                  onSeek={onSelectSeek}
                  onCycleStatus={handleCycleStatus}
                  onEdit={openEdit}
                  onOpenNotes={onOpenTimestampNotes}
                  onDelete={setDeleteTarget}
                />
              ))}
            </SortableContext>
          </DndContext>
        )}
      </div>

      {/* Create / Edit Timestamp Dialog */}
      <Dialog.Root open={dialogOpen} onOpenChange={setDialogOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/70" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-lg border border-[#2A3441] bg-[#151B23] p-6 focus:outline-none">
            <div className="flex items-center justify-between mb-4">
              <Dialog.Title className="text-base font-semibold text-[#E6EDF3]">
                {editing ? "Edit Timestamp" : "Add Timestamp"}
              </Dialog.Title>
              <button
                type="button"
                onClick={() => setDialogOpen(false)}
                aria-label="Close"
                className="h-8 w-8 rounded flex items-center justify-center text-[#919EAD] hover:bg-[#1C2530] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              {formError && (
                <div
                  role="alert"
                  className="rounded-md border border-[#F06C75]/35 bg-[#F06C75]/10 p-2.5 text-xs text-[#F06C75]"
                >
                  {formError}
                </div>
              )}

              <div>
                <Label htmlFor="ts-title">Title</Label>
                <Input
                  id="ts-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Core architecture overview"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="ts-start">Start Time</Label>
                  <Input
                    id="ts-start"
                    value={startStr}
                    onChange={(e) => setStartStr(e.target.value)}
                    placeholder="00:00:00"
                    className="font-mono"
                  />
                </div>
                <div>
                  <Label htmlFor="ts-end">End Time</Label>
                  <Input
                    id="ts-end"
                    value={endStr}
                    onChange={(e) => setEndStr(e.target.value)}
                    placeholder="00:05:00"
                    className="font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="ts-class">Classification</Label>
                  <select
                    id="ts-class"
                    value={classification}
                    onChange={(e) =>
                      setClassification(
                        e.target.value as TimestampClassification,
                      )
                    }
                    className="w-full h-9 px-2.5 rounded-md bg-[#0D1117] border border-[#2A3441] text-sm text-[#E6EDF3]"
                  >
                    <option value="must_watch">Must Watch</option>
                    <option value="important">Important</option>
                    <option value="skip">Skip</option>
                    <option value="unclassified">Unclassified</option>
                  </select>
                </div>
                <div>
                  <Label htmlFor="ts-status">Status</Label>
                  <select
                    id="ts-status"
                    value={status}
                    onChange={(e) =>
                      setStatus(e.target.value as TimestampStatus)
                    }
                    className="w-full h-9 px-2.5 rounded-md bg-[#0D1117] border border-[#2A3441] text-sm text-[#E6EDF3]"
                  >
                    <option value="not_started">Not Started</option>
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>
              </div>

              <div>
                <Label htmlFor="ts-desc">Description (optional)</Label>
                <Textarea
                  id="ts-desc"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Why this section matters..."
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" disabled={submitting}>
                  {submitting
                    ? "Saving..."
                    : editing
                      ? "Save Changes"
                      : "Add Timestamp"}
                </Button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Delete timestamp?"
        description={`Deleting "${deleteTarget?.title ?? ""}" will also permanently delete any Timestamp Notes attached to it.`}
        confirmLabel="Delete Timestamp"
        loading={submitting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
