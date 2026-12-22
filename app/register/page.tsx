"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Play, AlertTriangle, CheckCircle2 } from "lucide-react";
import { useAuth } from "@/src/components/auth-provider";
import {
  isSupabaseConfigured,
  registerWithEmail,
  signInWithGoogle,
} from "@/src/lib/supabase";
import { Button, Input, Label } from "@/src/components/ui/primitives";

export default function RegisterPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verifySent, setVerifySent] = useState(false);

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
      setError(msg || "Unable to sign up with Google via Supabase Auth.");
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!isSupabaseConfigured) {
      setError(
        "Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in Settings -> Secrets.",
      );
      return;
    }
    if (!email.trim() || password.length < 6) {
      setError("Enter a valid email and a password of at least 6 characters.");
      return;
    }
    setSubmitting(true);
    try {
      const data = await registerWithEmail(
        email.trim(),
        password,
        name.trim() || undefined,
      );
      if (data.session) {
        router.replace("/dashboard");
      } else {
        setVerifySent(true);
      }
    } catch (err) {
      const msg = (err as { message?: string })?.message ?? "";
      setError(msg || "Could not create account. Please try again.");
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
          <p className="text-sm text-[#919EAD]">
            Create your learning workspace
          </p>
        </div>

        <div className="rounded-lg border border-[#2A3441] bg-[#151B23] p-6 space-y-5">
          {verifySent ? (
            <div className="flex items-start gap-2.5 text-xs text-[#E6EDF3] leading-relaxed">
              <CheckCircle2 className="h-4 w-4 text-[#36C98F] shrink-0 mt-0.5" />
              <span>
                Account created. Check <strong>{email}</strong> for a Supabase
                confirmation link to finish signing in.
              </span>
            </div>
          ) : (
            <>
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

              <form onSubmit={handleRegister} className="space-y-4">
                <div>
                  <Label htmlFor="reg-name">Name (optional)</Label>
                  <Input
                    id="reg-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                  />
                </div>
                <div>
                  <Label htmlFor="reg-email">Email</Label>
                  <Input
                    id="reg-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                  />
                </div>
                <div>
                  <Label htmlFor="reg-password">Password</Label>
                  <Input
                    id="reg-password"
                    type="password"
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 6 characters"
                  />
                </div>
                <Button
                  type="submit"
                  variant="secondary"
                  className="w-full"
                  disabled={submitting}
                >
                  {submitting ? "Creating account..." : "Create account"}
                </Button>
              </form>
            </>
          )}
        </div>

        <p className="text-center text-xs text-[#919EAD]">
          Already have an account?{" "}
          <Link href="/login" className="text-[#36C98F] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
