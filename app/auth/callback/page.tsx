"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { isSupabaseConfigured, supabase } from "@/src/lib/supabase";
import { buttonVariants } from "@/src/components/ui/primitives";

export default function AuthCallbackPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const client = supabase;
    if (!isSupabaseConfigured || !client) {
      const id = requestAnimationFrame(() => {
        setError("Supabase environment variables are not configured.");
      });
      return () => cancelAnimationFrame(id);
    }

    let cancelled = false;

    void (async () => {
      const params = new URLSearchParams(window.location.search);
      const code = params.get("code");
      const errDesc = params.get("error_description");

      if (errDesc) {
        if (!cancelled) setError(errDesc);
        return;
      }

      if (code) {
        const { error: exchError } =
          await client.auth.exchangeCodeForSession(code);
        if (exchError) {
          if (!cancelled) setError(exchError.message);
          return;
        }
      }

      if (!cancelled) {
        const flowType = params.get("type");
        router.replace(
          flowType === "recovery" ? "/reset-password" : "/dashboard",
        );
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [router]);

  return (
    <div className="min-h-screen bg-[#0D1117] text-[#E6EDF3] flex flex-col items-center justify-center px-4 text-center space-y-4">
      {error ? (
        <>
          <h1 className="text-lg font-semibold text-[#F06C75]">
            Authentication failed
          </h1>
          <p className="text-xs text-[#919EAD] max-w-sm">{error}</p>
          <Link
            href="/login"
            className={buttonVariants({ variant: "secondary", size: "sm" })}
          >
            Back to Sign in
          </Link>
        </>
      ) : (
        <div className="flex items-center gap-3 text-sm text-[#919EAD]">
          <div className="h-4 w-4 rounded-full border-2 border-[#36C98F] border-t-transparent animate-spin" />
          <span>Completing sign in...</span>
        </div>
      )}
    </div>
  );
}
