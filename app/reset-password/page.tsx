"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Play, AlertTriangle, CheckCircle2 } from "lucide-react";
import { isSupabaseConfigured, supabase } from "@/src/lib/supabase";
import { Button, Input, Label } from "@/src/components/ui/primitives";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [ready, setReady] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const client = supabase;
    if (!isSupabaseConfigured || !client) {
      const id = requestAnimationFrame(() => {
        setError("Supabase is not configured yet.");
        setReady(true);
      });
      return () => cancelAnimationFrame(id);
    }

    let active = true;
    const { data: listener } = client.auth.onAuthStateChange((event) => {
      if (active && (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN")) {
        setReady(true);
      }
    });

    void client.auth.getSession().then(() => {
      if (active) setReady(true);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!supabase) {
      setError("Supabase is not configured yet.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setSubmitting(true);
    try {
      const { error: updateErr } = await supabase.auth.updateUser({ password });
      if (updateErr) throw updateErr;
      setDone(true);
      setTimeout(() => router.replace("/dashboard"), 1200);
    } catch (err) {
      const msg = (err as { message?: string })?.message ?? "";
      setError(
        msg ||
          "Could not update password. Open a fresh reset link from your email.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0D1117] flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center space-y-2">
          <Link
            href="/"
            className="inline-flex items-center gap-2 font-display font-semibold text-lg text-[#E6EDF3]"
          >
            <span className="h-7 w-7 rounded bg-[#36C98F]/15 text-[#36C98F] flex items-center justify-center">
              <Play className="h-3.5 w-3.5 fill-current" />
            </span>
            Litask
          </Link>
          <p className="text-sm text-[#919EAD]">Choose a new password</p>
        </div>

        <div className="rounded-lg border border-[#2A3441] bg-[#151B23] p-6 space-y-4">
          {done ? (
            <div className="flex items-start gap-2.5 text-xs text-[#E6EDF3] leading-relaxed">
              <CheckCircle2 className="h-4 w-4 text-[#36C98F] shrink-0 mt-0.5" />
              <span>
                Password updated via Supabase Auth. Redirecting to your
                dashboard...
              </span>
            </div>
          ) : !ready ? (
            <p className="text-xs text-[#919EAD] text-center py-4">
              Verifying reset link...
            </p>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div
                  role="alert"
                  className="rounded-md border border-[#F06C75]/35 bg-[#F06C75]/10 p-3 text-xs text-[#F06C75] flex items-start gap-2"
                >
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}
              <div>
                <Label htmlFor="new-password">New password</Label>
                <Input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                />
              </div>
              <div>
                <Label htmlFor="confirm-password">Confirm password</Label>
                <Input
                  id="confirm-password"
                  type="password"
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  placeholder="Repeat new password"
                />
              </div>
              <Button
                type="submit"
                variant="primary"
                className="w-full"
                disabled={submitting}
              >
                {submitting ? "Updating..." : "Update password"}
              </Button>
            </form>
          )}
        </div>

        <p className="text-center text-xs text-[#919EAD]">
          <Link href="/login" className="text-[#36C98F] hover:underline">
            Back to sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
