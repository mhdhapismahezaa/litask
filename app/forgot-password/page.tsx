"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Play, CheckCircle2, AlertTriangle } from "lucide-react";
import { isSupabaseConfigured, resetPassword } from "@/src/lib/supabase";
import { Button, Input, Label } from "@/src/components/ui/primitives";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!isSupabaseConfigured) {
      setError("Supabase is not configured yet.");
      return;
    }
    if (!email.trim()) {
      setError("Enter your account email.");
      return;
    }
    setSubmitting(true);
    try {
      await resetPassword(email.trim());
      setSent(true);
    } catch {
      setError(
        "Unable to send reset email. Confirm your email address and try again.",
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
          <p className="text-sm text-[#919EAD]">Reset your password</p>
        </div>

        <div className="rounded-lg border border-[#2A3441] bg-[#151B23] p-6 space-y-4">
          {sent ? (
            <div className="flex items-start gap-2.5 text-sm text-[#36C98F]">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              <p className="text-[#E6EDF3] text-xs leading-relaxed">
                If an account exists for {email}, a password reset link has been
                sent.
              </p>
            </div>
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
                <Label htmlFor="reset-email">Email</Label>
                <Input
                  id="reset-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                />
              </div>
              <Button
                type="submit"
                variant="primary"
                className="w-full"
                disabled={submitting}
              >
                {submitting ? "Sending..." : "Send reset link"}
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
