"use client";

import React, { useMemo, useState } from "react";
import * as Popover from "@radix-ui/react-popover";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SelectOption {
  value: string;
  label: string;
  color?: string | null;
  imageUrl?: string | null;
}

export function SearchableSelect({
  value,
  onChange,
  options,
  placeholder = "Select option...",
  emptyLabel = "None",
  ariaLabel,
  allowClear = true,
}: {
  value: string;
  onChange: (nextValue: string) => void;
  options: SelectOption[];
  placeholder?: string;
  emptyLabel?: string;
  ariaLabel?: string;
  allowClear?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const listboxId = React.useId();

  const selected = useMemo(
    () => options.find((opt) => opt.value === value) ?? null,
    [options, value],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => o.label.toLowerCase().includes(q));
  }, [options, query]);

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-label={ariaLabel ?? placeholder}
          className="w-full h-9 px-3 rounded-md bg-[#0D1117] border border-[#2A3441] text-sm text-left flex items-center justify-between gap-2 hover:border-[#3B4859] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#36C98F] cursor-pointer"
        >
          <span className="flex items-center gap-2 min-w-0 truncate">
            {selected ? (
              <>
                {selected.imageUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={selected.imageUrl}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="h-5 w-5 rounded-full object-cover shrink-0"
                  />
                )}
                {selected.color && (
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: selected.color }}
                    aria-hidden="true"
                  />
                )}
                <span className="truncate text-[#E6EDF3]">
                  {selected.label}
                </span>
              </>
            ) : (
              <span className="text-[#6B7785] truncate">{placeholder}</span>
            )}
          </span>
          <ChevronDown className="h-4 w-4 text-[#919EAD] shrink-0" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={4}
          className="z-50 w-[var(--radix-popover-trigger-width)] min-w-[220px] rounded-md border border-[#2A3441] bg-[#1C2530] p-1.5"
        >
          <div className="relative mb-1.5">
            <Search className="h-3.5 w-3.5 text-[#6B7785] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search..."
              aria-label="Filter options"
              className="w-full h-8 pl-8 pr-2 rounded bg-[#0D1117] border border-[#2A3441] text-xs text-[#E6EDF3] placeholder:text-[#6B7785] focus:outline-none focus:ring-1 focus:ring-[#36C98F]"
            />
          </div>
          <div
            id={listboxId}
            role="listbox"
            className="max-h-52 overflow-y-auto space-y-0.5"
          >
            {allowClear && (
              <button
                type="button"
                onClick={() => {
                  onChange("");
                  setOpen(false);
                  setQuery("");
                }}
                className={cn(
                  "w-full px-2.5 py-1.5 rounded text-xs flex items-center justify-between text-left hover:bg-[#2A3441] cursor-pointer",
                  !value ? "text-[#36C98F]" : "text-[#919EAD]",
                )}
              >
                <span className="flex items-center gap-2">
                  <X className="h-3 w-3" />
                  {emptyLabel}
                </span>
                {!value && <Check className="h-3.5 w-3.5" />}
              </button>
            )}
            {filtered.length === 0 ? (
              <p className="px-2.5 py-3 text-xs text-[#6B7785] text-center">
                No matches found
              </p>
            ) : (
              filtered.map((opt) => {
                const active = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                      setQuery("");
                    }}
                    className={cn(
                      "w-full px-2.5 py-1.5 rounded text-xs flex items-center justify-between text-left hover:bg-[#2A3441] cursor-pointer",
                      active
                        ? "bg-[#2A3441]/60 text-[#E6EDF3]"
                        : "text-[#E6EDF3]",
                    )}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      {opt.imageUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={opt.imageUrl}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="h-5 w-5 rounded-full object-cover shrink-0"
                        />
                      )}
                      {opt.color && (
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: opt.color }}
                          aria-hidden="true"
                        />
                      )}
                      <span className="truncate">{opt.label}</span>
                    </span>
                    {active && (
                      <Check className="h-3.5 w-3.5 text-[#36C98F] shrink-0" />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
