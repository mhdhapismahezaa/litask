"use client";

import { create } from "zustand";

interface LibraryQueryState {
  search: string;
  categoryId: string;
  channelId: string;
  tagId: string;
  progress: string;
  classification: string;
  hasNotes: string;
  dateAdded: string;
  sort: string;
  scrollY: number;
}

interface LitaskStore {
  sidebarCollapsed: boolean;
  sidebarOverrideSet: boolean;
  libraryView: "grid" | "list" | null;
  categoryView: "grid" | "list" | null;
  channelView: "grid" | "list" | null;
  watchLaterView: "grid" | "list" | null;
  libraryQuery: LibraryQueryState;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setLibraryView: (view: "grid" | "list") => void;
  setCategoryView: (view: "grid" | "list") => void;
  setChannelView: (view: "grid" | "list") => void;
  setWatchLaterView: (view: "grid" | "list") => void;
  setLibraryQuery: (partial: Partial<LibraryQueryState>) => void;
  resetLibraryQuery: () => void;
  hydratePreferences: (prefs: {
    sidebarCollapsed?: boolean;
    libraryView?: "grid" | "list";
    categoryView?: "grid" | "list";
    channelView?: "grid" | "list";
    watchLaterView?: "grid" | "list";
  }) => void;
}

const DEFAULT_QUERY: LibraryQueryState = {
  search: "",
  categoryId: "all",
  channelId: "all",
  tagId: "all",
  progress: "all",
  classification: "all",
  hasNotes: "all",
  dateAdded: "all",
  sort: "recent",
  scrollY: 0,
};

export const useLitaskStore = create<LitaskStore>((set) => ({
  sidebarCollapsed: false,
  sidebarOverrideSet: false,
  libraryView: null,
  categoryView: null,
  channelView: null,
  watchLaterView: null,
  libraryQuery: DEFAULT_QUERY,
  setSidebarCollapsed: (collapsed) =>
    set({ sidebarCollapsed: collapsed, sidebarOverrideSet: true }),
  setLibraryView: (view) => set({ libraryView: view }),
  setCategoryView: (view) => set({ categoryView: view }),
  setChannelView: (view) => set({ channelView: view }),
  setWatchLaterView: (view) => set({ watchLaterView: view }),
  setLibraryQuery: (partial) =>
    set((state) => ({ libraryQuery: { ...state.libraryQuery, ...partial } })),
  resetLibraryQuery: () => set({ libraryQuery: DEFAULT_QUERY }),
  hydratePreferences: (prefs) =>
    set((state) => ({
      sidebarCollapsed: state.sidebarOverrideSet
        ? state.sidebarCollapsed
        : (prefs.sidebarCollapsed ?? false),
      libraryView: state.libraryView ?? prefs.libraryView ?? null,
      categoryView: state.categoryView ?? prefs.categoryView ?? null,
      channelView: state.channelView ?? prefs.channelView ?? null,
      watchLaterView: state.watchLaterView ?? prefs.watchLaterView ?? null,
    })),
}));
