"use client";

import React, { useEffect, useRef, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import LinkExt from "@tiptap/extension-link";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import Placeholder from "@tiptap/extension-placeholder";
import {
  Undo2,
  Redo2,
  Heading2,
  Bold,
  Italic,
  Underline as UnderlineIcon,
  List,
  ListOrdered,
  CheckSquare,
  Link2,
  RemoveFormatting,
  Unlink,
} from "lucide-react";
import { authFetch } from "@/src/lib/supabase";
import { isSafeHttpUrl } from "@/src/lib/sanitize";
import { cn } from "@/lib/utils";

type SaveStatus = "idle" | "editing" | "pending" | "saving" | "saved" | "error";

export function NotesEditor({
  endpoint,
  initialContent,
  placeholder = "Write structured notes here...",
}: {
  endpoint: string;
  initialContent: Record<string, unknown> | null;
  placeholder?: string;
}) {
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [hasSelection, setHasSelection] = useState(false);
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [linkInput, setLinkInput] = useState("");

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seqRef = useRef(0);
  const activeEndpointRef = useRef(endpoint);
  useEffect(() => {
    activeEndpointRef.current = endpoint;
  }, [endpoint]);

  const performSave = async (
    targetEndpoint: string,
    json: Record<string, unknown>,
    html: string,
  ) => {
    const mySeq = ++seqRef.current;
    setSaveStatus("saving");
    try {
      const res = await authFetch(targetEndpoint, {
        method: "PUT",
        body: JSON.stringify({ contentJson: json, contentHtml: html }),
      });
      if (!res.ok) {
        if (mySeq === seqRef.current) setSaveStatus("error");
        return;
      }
      if (mySeq === seqRef.current) setSaveStatus("saved");
    } catch {
      if (mySeq === seqRef.current) setSaveStatus("error");
    }
  };

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      Underline,
      LinkExt.configure({
        openOnClick: true,
        HTMLAttributes: {
          rel: "noopener noreferrer nofollow",
          target: "_blank",
        },
      }),
      TaskList,
      TaskItem.configure({ nested: true }),
      Placeholder.configure({ placeholder }),
    ],
    content: initialContent ?? "",
    onSelectionUpdate: ({ editor: ed }) => {
      setHasSelection(!ed.state.selection.empty);
    },
    onUpdate: ({ editor: ed }) => {
      setSaveStatus("editing");
      if (debounceRef.current) clearTimeout(debounceRef.current);
      const targetEndpoint = activeEndpointRef.current;
      const json = ed.getJSON() as Record<string, unknown>;
      const html = ed.getHTML();
      debounceRef.current = setTimeout(() => {
        setSaveStatus("pending");
        void performSave(targetEndpoint, json, html);
      }, 800);
    },
  });

  useEffect(() => {
    if (!editor) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    seqRef.current += 1;
    editor.commands.setContent(initialContent ?? "", { emitUpdate: false });
    const resetTimer = queueMicrotask(() => setSaveStatus("idle"));
    void resetTimer;
    // Reset only when switching note document endpoint
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endpoint, editor]);

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  if (!editor) {
    return (
      <div className="rounded-lg border border-[#2A3441] bg-[#151B23] p-4 min-h-[260px] text-xs text-[#919EAD]">
        Loading editor...
      </div>
    );
  }

  const applyLink = () => {
    const trimmed = linkInput.trim();
    if (!trimmed) {
      editor.chain().focus().unsetLink().run();
    } else {
      const normalized = /^https?:\/\//i.test(trimmed)
        ? trimmed
        : `https://${trimmed}`;
      if (isSafeHttpUrl(normalized)) {
        editor
          .chain()
          .focus()
          .extendMarkRange("link")
          .setLink({ href: normalized })
          .run();
      }
    }
    setLinkModalOpen(false);
    setLinkInput("");
  };

  const toolbarBtn = (
    active: boolean,
    label: string,
    icon: React.ReactNode,
    onClick: () => void,
    disabled?: boolean,
  ) => (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      aria-pressed={active}
      className={cn(
        "h-8 w-8 rounded flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40 disabled:pointer-events-none",
        active
          ? "bg-[#1C2530] text-[#36C98F]"
          : "text-[#919EAD] hover:text-[#E6EDF3] hover:bg-[#1C2530]",
      )}
    >
      {icon}
    </button>
  );

  const statusText: Record<SaveStatus, string> = {
    idle: "",
    editing: "Editing",
    pending: "Pending...",
    saving: "Saving...",
    saved: "Saved",
    error: "Save failed",
  };

  return (
    <div className="rounded-lg border border-[#2A3441] bg-[#151B23] overflow-hidden">
      {/* Always-visible minimal toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2A3441] bg-[#0D1117]/60 px-2.5 py-1.5">
        <div className="flex flex-wrap items-center gap-0.5">
          {toolbarBtn(
            false,
            "Undo",
            <Undo2 className="h-3.5 w-3.5" />,
            () => editor.chain().focus().undo().run(),
            !editor.can().undo(),
          )}
          {toolbarBtn(
            false,
            "Redo",
            <Redo2 className="h-3.5 w-3.5" />,
            () => editor.chain().focus().redo().run(),
            !editor.can().redo(),
          )}
          <span className="w-px h-4 bg-[#2A3441] mx-1" aria-hidden="true" />
          {toolbarBtn(
            editor.isActive("heading", { level: 2 }),
            "Heading",
            <Heading2 className="h-3.5 w-3.5" />,
            () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
          )}
          {toolbarBtn(
            editor.isActive("bold"),
            "Bold",
            <Bold className="h-3.5 w-3.5" />,
            () => editor.chain().focus().toggleBold().run(),
          )}
          {toolbarBtn(
            editor.isActive("italic"),
            "Italic",
            <Italic className="h-3.5 w-3.5" />,
            () => editor.chain().focus().toggleItalic().run(),
          )}
          {toolbarBtn(
            editor.isActive("underline"),
            "Underline",
            <UnderlineIcon className="h-3.5 w-3.5" />,
            () => editor.chain().focus().toggleUnderline().run(),
          )}
          <span className="w-px h-4 bg-[#2A3441] mx-1" aria-hidden="true" />
          {toolbarBtn(
            editor.isActive("bulletList"),
            "Bullet list",
            <List className="h-3.5 w-3.5" />,
            () => editor.chain().focus().toggleBulletList().run(),
          )}
          {toolbarBtn(
            editor.isActive("orderedList"),
            "Numbered list",
            <ListOrdered className="h-3.5 w-3.5" />,
            () => editor.chain().focus().toggleOrderedList().run(),
          )}
          {toolbarBtn(
            editor.isActive("taskList"),
            "Checklist",
            <CheckSquare className="h-3.5 w-3.5" />,
            () => editor.chain().focus().toggleTaskList().run(),
          )}
          {toolbarBtn(
            editor.isActive("link"),
            "Link",
            <Link2 className="h-3.5 w-3.5" />,
            () => {
              const current = editor.getAttributes("link").href ?? "";
              setLinkInput(current);
              setLinkModalOpen((o) => !o);
            },
          )}
        </div>

        <div className="flex items-center gap-2 text-xs pr-1">
          {saveStatus !== "idle" && (
            <span
              className={cn(
                saveStatus === "error"
                  ? "text-[#F06C75]"
                  : saveStatus === "saved"
                    ? "text-[#36C98F]"
                    : "text-[#919EAD]",
              )}
            >
              {statusText[saveStatus]}
            </span>
          )}
        </div>
      </div>

      {/* Contextual toolbar on text selection */}
      {hasSelection && (
        <div className="flex items-center gap-1 border-b border-[#2A3441] bg-[#1C2530]/80 px-3 py-1 text-xs">
          <span className="text-[#919EAD] mr-1">Selection:</span>
          {editor.isActive("link") && (
            <button
              type="button"
              onClick={() => editor.chain().focus().unsetLink().run()}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded hover:bg-[#2A3441] text-[#E6EDF3] cursor-pointer"
            >
              <Unlink className="h-3 w-3" />
              Remove link
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              editor.chain().focus().unsetAllMarks().clearNodes().run()
            }
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded hover:bg-[#2A3441] text-[#E6EDF3] cursor-pointer"
          >
            <RemoveFormatting className="h-3 w-3" />
            Clear formatting
          </button>
        </div>
      )}

      {linkModalOpen && (
        <div className="flex items-center gap-2 border-b border-[#2A3441] bg-[#1C2530] px-3 py-2">
          <input
            type="url"
            value={linkInput}
            onChange={(e) => setLinkInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                applyLink();
              } else if (e.key === "Escape") {
                setLinkModalOpen(false);
              }
            }}
            placeholder="https://example.com"
            aria-label="Link URL"
            className="flex-1 h-8 px-2.5 rounded bg-[#0D1117] border border-[#2A3441] text-xs text-[#E6EDF3] focus:outline-none focus:ring-1 focus:ring-[#36C98F]"
          />
          <button
            type="button"
            onClick={applyLink}
            className="h-8 px-3 rounded bg-[#36C98F] text-[#0D1117] text-xs font-semibold cursor-pointer"
          >
            Apply
          </button>
          <button
            type="button"
            onClick={() => setLinkModalOpen(false)}
            className="h-8 px-2.5 rounded border border-[#2A3441] text-[#919EAD] text-xs cursor-pointer"
          >
            Cancel
          </button>
        </div>
      )}

      <div className="litask-editor p-4">
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
