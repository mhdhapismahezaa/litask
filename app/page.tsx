"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Play, ArrowRight, CheckCircle2, Clock, BookOpen } from "lucide-react";
import { useAuth } from "@/src/components/auth-provider";
import { buttonVariants } from "@/src/components/ui/primitives";

export default function HomePage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && user) {
      router.replace("/dashboard");
    }
  }, [loading, user, router]);

  return (
    <div className="min-h-screen bg-[#0D1117] text-[#E6EDF3] flex flex-col">
      <header className="h-16 px-6 lg:px-10 border-b border-[#2A3441] flex items-center justify-between gap-8">
        <Link
          href="/"
          aria-label="Litask"
          className="flex items-center gap-2 font-display font-semibold text-base tracking-tight text-[#E6EDF3] whitespace-nowrap shrink-0"
        >
          <span className="h-6 w-6 rounded bg-[#36C98F]/15 text-[#36C98F] flex items-center justify-center">
            <Play className="h-3.5 w-3.5 fill-current" />
          </span>
          Litask
        </Link>

        <div className="flex items-center gap-3 shrink-0">
          <Link
            href="/login"
            className={buttonVariants({ variant: "primary", size: "sm" })}
          >
            Open Litask
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </header>

      <main className="flex-1 flex items-center">
        <div className="w-full max-w-[1160px] mx-auto px-6 lg:px-10 py-16 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight leading-[1.1] text-[#E6EDF3] [text-wrap:balance]">
              Learn what matters.
              <br />
              <span className="text-[#919EAD]">Skip what doesn&rsquo;t.</span>
            </h1>
            <p className="text-base text-[#919EAD] max-w-xl leading-relaxed">
              Your personal YouTube learning library. Slice long lectures into
              focused timestamps, mark what to watch or skip, schedule realistic
              study days, and keep structured notes next to every video.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href="/login"
                className={buttonVariants({ variant: "primary", size: "lg" })}
              >
                Continue with Account
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/register"
                className={buttonVariants({ variant: "outline", size: "lg" })}
              >
                Create Account
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-lg border border-[#2A3441] bg-[#151B23] p-5 space-y-4">
              <div className="flex items-start gap-3">
                <Clock className="h-4 w-4 text-[#36C98F] mt-0.5 shrink-0" />
                <div>
                  <h2 className="text-sm font-semibold text-[#E6EDF3]">
                    Precision Timestamps
                  </h2>
                  <p className="mt-1 text-xs text-[#919EAD] leading-relaxed">
                    Classify every segment as Must Watch, Important, or Skip.
                    Track weighted progress based on actual segment duration.
                  </p>
                </div>
              </div>
              <div className="border-t border-[#2A3441] pt-4 flex items-start gap-3">
                <CheckCircle2 className="h-4 w-4 text-[#36C98F] mt-0.5 shrink-0" />
                <div>
                  <h2 className="text-sm font-semibold text-[#E6EDF3]">
                    Structured Study Days
                  </h2>
                  <p className="mt-1 text-xs text-[#919EAD] leading-relaxed">
                    Schedule one focused video per day with clear target
                    durations, snapshots that survive deletion, and verified
                    playback tracking.
                  </p>
                </div>
              </div>
              <div className="border-t border-[#2A3441] pt-4 flex items-start gap-3">
                <BookOpen className="h-4 w-4 text-[#36C98F] mt-0.5 shrink-0" />
                <div>
                  <h2 className="text-sm font-semibold text-[#E6EDF3]">
                    Video &amp; Timestamp Notes
                  </h2>
                  <p className="mt-1 text-xs text-[#919EAD] leading-relaxed">
                    Write rich notes with checklists, headings, and links that
                    autosave beside the embedded player.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
