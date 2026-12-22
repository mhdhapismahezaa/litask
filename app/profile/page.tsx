"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/src/components/app-shell";
import { useAuth } from "@/src/components/auth-provider";
import { authFetch, logOut } from "@/src/lib/supabase";
import { Button, Input, Label, Skeleton } from "@/src/components/ui/primitives";

export default function ProfilePage() {
  const { user } = useAuth();
  const router = useRouter();
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
    const metaName =
      typeof meta["full_name"] === "string"
        ? meta["full_name"]
        : typeof meta["name"] === "string"
          ? meta["name"]
          : "";
    const metaAvatar =
      typeof meta["avatar_url"] === "string"
        ? meta["avatar_url"]
        : typeof meta["picture"] === "string"
          ? meta["picture"]
          : null;

    void (async () => {
      try {
        const res = await authFetch("/api/preferences");
        if (res.ok) {
          const d = await res.json();
          setDisplayName(d.displayName ?? metaName);
          setEmail(d.email ?? user.email ?? "");
          setAvatarUrl(d.avatarUrl ?? metaAvatar);
        }
      } catch {
        toast.error("Failed to load profile.");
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
        body: JSON.stringify({ displayName: displayName.trim() || null }),
      });
      if (!res.ok) throw new Error();
      toast.success("Profile updated.");
    } catch {
      toast.error("Failed to update profile.");
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    await logOut();
    router.replace("/login");
  };

  return (
    <AppShell>
      <div className="max-w-lg space-y-6">
        {loading ? (
          <Skeleton className="h-56 w-full" />
        ) : (
          <div className="rounded-lg border border-[#2A3441] bg-[#151B23] p-6 space-y-6">
            <div className="flex items-center gap-4">
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={avatarUrl}
                  alt={displayName || email}
                  referrerPolicy="no-referrer"
                  className="h-14 w-14 rounded-full object-cover bg-[#1C2530]"
                />
              ) : (
                <div className="h-14 w-14 rounded-full bg-[#1C2530] text-[#E6EDF3] flex items-center justify-center text-lg font-semibold">
                  {(displayName || email || "U").charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-base font-semibold text-[#E6EDF3] truncate">
                  {displayName || "Litask Learner"}
                </p>
                <p className="text-xs text-[#919EAD] truncate">{email}</p>
              </div>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <Label htmlFor="prof-name">Display Name</Label>
                <Input
                  id="prof-name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Your name"
                />
              </div>
              <div>
                <Label htmlFor="prof-email">Account Email</Label>
                <Input id="prof-email" value={email} disabled />
              </div>
              <div className="flex items-center justify-between pt-2">
                <Button variant="danger" size="sm" onClick={handleSignOut}>
                  <LogOut className="h-3.5 w-3.5" />
                  Log out
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={saving}
                >
                  {saving ? "Saving..." : "Save Profile"}
                </Button>
              </div>
            </form>
          </div>
        )}
      </div>
    </AppShell>
  );
}
