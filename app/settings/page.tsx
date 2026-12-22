"use client";

import React, { useEffect, useState } from "react";
import { toast } from "sonner";
import { AppShell } from "@/src/components/app-shell";
import { useAuth } from "@/src/components/auth-provider";
import { authFetch } from "@/src/lib/supabase";
import { useLitaskStore } from "@/src/lib/store";
import { Button, Input, Label, Skeleton } from "@/src/components/ui/primitives";

export default function SettingsPage() {
  const { user, setTimezone } = useAuth();
  const hydratePreferences = useLitaskStore((s) => s.hydratePreferences);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [libraryView, setLibraryView] = useState<"grid" | "list">("grid");
  const [categoryView, setCategoryView] = useState<"grid" | "list">("grid");
  const [channelView, setChannelView] = useState<"grid" | "list">("grid");
  const [watchLaterView, setWatchLaterView] = useState<"grid" | "list">("grid");
  const [defaultTargetMinutes, setDefaultTargetMinutes] = useState(120);
  const [tz, setTz] = useState("UTC");

  useEffect(() => {
    if (!user) return;
    void (async () => {
      try {
        const res = await authFetch("/api/preferences");
        if (res.ok) {
          const d = await res.json();
          setLibraryView(d.libraryView ?? "grid");
          setCategoryView(d.categoryView ?? "grid");
          setChannelView(d.channelView ?? "grid");
          setWatchLaterView(d.watchLaterView ?? "grid");
          setDefaultTargetMinutes(d.defaultTargetMinutes ?? 120);
          setTz(
            d.timezone ??
              Intl.DateTimeFormat().resolvedOptions().timeZone ??
              "UTC",
          );
        }
      } catch {
        toast.error("Failed to load settings.");
      } finally {
        setLoading(false);
      }
    })();
  }, [user]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await authFetch("/api/preferences", {
        method: "PATCH",
        body: JSON.stringify({
          libraryView,
          categoryView,
          channelView,
          watchLaterView,
          defaultTargetMinutes,
          timezone: tz.trim() || "UTC",
        }),
      });
      if (!res.ok) throw new Error();
      hydratePreferences({
        libraryView,
        categoryView,
        channelView,
        watchLaterView,
      });
      setTimezone(tz.trim() || "UTC");
      toast.success("Settings saved.");
    } catch {
      toast.error("Failed to save settings.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell>
      <div className="max-w-xl">
        {loading ? (
          <Skeleton className="h-64 w-full" />
        ) : (
          <form
            onSubmit={handleSave}
            className="rounded-lg border border-[#2A3441] bg-[#151B23] p-6 space-y-5"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <ViewSelect
                label="My Library Default View"
                value={libraryView}
                onChange={setLibraryView}
              />
              <ViewSelect
                label="Categories Default View"
                value={categoryView}
                onChange={setCategoryView}
              />
              <ViewSelect
                label="Channels Default View"
                value={channelView}
                onChange={setChannelView}
              />
              <ViewSelect
                label="Watch Later Default View"
                value={watchLaterView}
                onChange={setWatchLaterView}
              />
            </div>

            <div>
              <Label htmlFor="default-target">
                Default Study Target (minutes)
              </Label>
              <Input
                id="default-target"
                type="number"
                min={15}
                max={1440}
                value={defaultTargetMinutes}
                onChange={(e) =>
                  setDefaultTargetMinutes(Number(e.target.value) || 120)
                }
                className="max-w-[180px] font-mono"
              />
            </div>

            <div>
              <Label htmlFor="timezone-input">Activity Timezone (IANA)</Label>
              <Input
                id="timezone-input"
                value={tz}
                onChange={(e) => setTz(e.target.value)}
                placeholder="Asia/Jakarta"
              />
            </div>

            <div className="pt-2 flex justify-end">
              <Button type="submit" variant="primary" disabled={saving}>
                {saving ? "Saving..." : "Save Settings"}
              </Button>
            </div>
          </form>
        )}
      </div>
    </AppShell>
  );
}

function ViewSelect({
  label,
  value,
  onChange,
}: {
  label: string;
  value: "grid" | "list";
  onChange: (v: "grid" | "list") => void;
}) {
  return (
    <div>
      <Label>{label}</Label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as "grid" | "list")}
        className="w-full h-9 px-2.5 rounded-md bg-[#0D1117] border border-[#2A3441] text-sm text-[#E6EDF3]"
      >
        <option value="grid">Grid</option>
        <option value="list">List</option>
      </select>
    </div>
  );
}
