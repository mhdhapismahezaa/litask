"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Play, AlertTriangle } from "lucide-react";
import { useAuth } from "@/src/components/auth-provider";
import {
  isSupabaseConfigured,
  signInWithEmail,
  signInWithGoogle,
} from "@/src/lib/supabase";
import { Button, Input, Label } from "@/src/components/ui/primitives";

export default function LoginPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && user) router.replace("/dashboard");
  }, [loading, user, router]);

  const handleGoogle = async () => {
    setError(null);
    if (!isSupabaseConfigured) {
      setError(
        "Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in Settings -> Secrets.",
      );
      return;
    }
    setSubmitting(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = (err as { message?: string })?.message ?? "";
      setError(msg || "Unable to sign in with Google via Supabase Auth.");
      setSubmitting(false);
    }
  };

  const handleEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!isSupabaseConfigured) {
      setError(
        "Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in Settings -> Secrets.",
      );
      return;
    }
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }
    setSubmitting(true);
    try {
      await signInWithEmail(email.trim(), password);
      router.replace("/dashboard");
    } catch (err) {
      const msg = (err as { message?: string })?.message ?? "";
      setError(msg || "Invalid email or password.");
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
          <p className="text-sm text-[#919EAD]">Sign in with Supabase Auth</p>
        </div>

        <div className="rounded-lg border border-[#2A3441] bg-[#151B23] p-6 space-y-5">
          {!isSupabaseConfigured && (
            <div
              role="status"
              className="rounded-md border border-[#E9B44C]/35 bg-[#E9B44C]/10 p-3 text-xs text-[#E9B44C] leading-relaxed"
            >
              Configure{" "}
              <span className="font-mono">NEXT_PUBLIC_SUPABASE_URL</span>,{" "}
              <span className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</span>,
              and <span className="font-mono">DATABASE_URL</span> to connect
              your Supabase project.
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-md border border-[#F06C75]/35 bg-[#F06C75]/10 p-3 text-xs text-[#F06C75] flex items-start gap-2"
            >
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <Button
            variant="primary"
            className="w-full"
            disabled={submitting}
            onClick={handleGoogle}
          >
            Continue with Google
          </Button>

          <div className="relative flex items-center gap-3">
            <span className="h-px flex-1 bg-[#2A3441]" />
            <span className="text-xs text-[#6B7785]">or email</span>
            <span className="h-px flex-1 bg-[#2A3441]" />
          </div>

          <form onSubmit={handleEmail} className="space-y-4">
            <div>
              <Label htmlFor="login-email">Email</Label>
              <Input
                id="login-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <Label htmlFor="login-password" className="mb-0">
                  Password
                </Label>
                <Link
                  href="/forgot-password"
                  className="text-xs text-[#36C98F] hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <Input
                id="login-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>
            <Button
              type="submit"
              variant="secondary"
              className="w-full"
              disabled={submitting}
            >
              {submitting ? "Signing in..." : "Sign in"}
            </Button>
          </form>
        </div>

        <p className="text-center text-xs text-[#919EAD]">
          Don&rsquo;t have an account?{" "}
          <Link href="/register" className="text-[#36C98F] hover:underline">
            Register
          </Link>
        </p>
      </div>
    </div>
  );
}
