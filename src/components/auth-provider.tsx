"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { User } from "@supabase/supabase-js";
import { authFetch, isSupabaseConfigured, supabase } from "@/src/lib/supabase";
import { useLitaskStore } from "@/src/lib/store";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  timezone: string;
  setTimezone: (tz: string) => void;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  timezone: "UTC",
  setTimezone: () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [timezone, setTimezone] = useState("UTC");
  const hydratePreferences = useLitaskStore((s) => s.hydratePreferences);
  const hydratedUserIdRef = useRef<string | null>(null);
  const initializedRef = useRef(false);

  useEffect(() => {
    const client = supabase;
    if (!isSupabaseConfigured || !client) {
      const id = requestAnimationFrame(() => {
        const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
        if (detected)
          setTimezone((prev) => (prev === detected ? prev : detected));
        setLoading(false);
      });
      return () => cancelAnimationFrame(id);
    }

    let active = true;

    const applySessionUser = async (
      nextUser: User | null,
      options: { forceUserUpdate?: boolean } = {},
    ) => {
      if (!active) return;

      const nextId = nextUser?.id ?? null;

      // Keep the existing user reference and skip re-hydration when returning
      // to a tab or refreshing the access token for the same signed-in user.
      if (
        initializedRef.current &&
        nextId !== null &&
        nextId === hydratedUserIdRef.current &&
        !options.forceUserUpdate
      ) {
        return;
      }

      initializedRef.current = true;

      if (nextUser) {
        const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
        if (detected)
          setTimezone((prev) => (prev === detected ? prev : detected));

        setUser((prev) => {
          if (!options.forceUserUpdate && prev?.id === nextUser.id) {
            return prev;
          }
          return nextUser;
        });

        if (hydratedUserIdRef.current !== nextId) {
          hydratedUserIdRef.current = nextId;
          try {
            const res = await authFetch("/api/preferences");
            if (res.ok && active) {
              const prefs = await res.json();
              hydratePreferences({
                sidebarCollapsed: prefs.sidebarCollapsed,
                libraryView: prefs.libraryView,
                categoryView: prefs.categoryView,
                channelView: prefs.channelView,
                watchLaterView: prefs.watchLaterView,
              });
              if (prefs.timezone) {
                setTimezone((prev) =>
                  prev === prefs.timezone ? prev : prefs.timezone,
                );
              }
            }
          } catch {
            // Non-fatal during initial session hydration
          }
        }
      } else {
        hydratedUserIdRef.current = null;
        setUser(null);
      }

      if (active) setLoading(false);
    };

    void client.auth.getSession().then(({ data }) => {
      void applySessionUser(data.session?.user ?? null);
    });

    const { data: listener } = client.auth.onAuthStateChange(
      (event, session) => {
        // Ignore background token refreshes / window-focus re-emissions for the same user
        if (event === "TOKEN_REFRESHED") {
          return;
        }
        if (event === "USER_UPDATED") {
          void applySessionUser(session?.user ?? null, {
            forceUserUpdate: true,
          });
          return;
        }
        if (event === "SIGNED_OUT") {
          void applySessionUser(null);
          return;
        }
        void applySessionUser(session?.user ?? null);
      },
    );

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [hydratePreferences]);

  const value = useMemo(
    () => ({ user, loading, timezone, setTimezone }),
    [user, loading, timezone],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
