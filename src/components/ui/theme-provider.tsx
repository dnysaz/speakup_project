"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import { createClient } from "@/lib/supabase/client";

/** 5 soft themes — kalem, bukan warna mencolok */
export const THEMES = [
  {
    id: "blue",
    name: "Blue",
    primary: "#1a73e8",
    dark: "#1557b0",
    light: "#e8f0fe",
  },
  {
    id: "sage",
    name: "Sage",
    primary: "#3b8a6e",
    dark: "#2d6e57",
    light: "#d4ede3",
  },
  {
    id: "lavender",
    name: "Lavender",
    primary: "#7c5cfc",
    dark: "#5c3fc9",
    light: "#ede9fe",
  },
  {
    id: "sky",
    name: "Sky",
    primary: "#0e9f8a",
    dark: "#0b7d6c",
    light: "#d4f5f0",
  },
  {
    id: "blush",
    name: "Blush",
    primary: "#d66b7a",
    dark: "#b8505f",
    light: "#fbeaec",
  },
] as const;

const STORAGE_KEY = "speak-up-config";

/** Subscribe to local config changes (same-tab custom event + cross-tab storage event) */
function subscribeToLocalConfig(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener("site-config-changed", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("site-config-changed", callback);
  };
}

function getLocalConfigSnapshot() {
  try {
    return localStorage.getItem(STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

function getServerConfigSnapshot() {
  return "";
}

/** Read localStorage config without causing a hydration mismatch */
export function useLocalConfig(): Record<string, unknown> {
  const raw = useSyncExternalStore(
    subscribeToLocalConfig,
    getLocalConfigSnapshot,
    getServerConfigSnapshot
  );

  return useMemo(() => {
    if (!raw) return {};
    try {
      return JSON.parse(raw);
    } catch {
      return {};
    }
  }, [raw]);
}

/** Read full config from localStorage (sync — no flash on reload) */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function readLocalConfig(): Record<string, any> {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return JSON.parse(saved);
  } catch {}
  return {};
}

/** Save field(s) to localStorage config */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function saveLocalConfig(values: Record<string, any>) {
  try {
    const current = readLocalConfig();
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...current, ...values }));
  } catch {}
}

/** Apply theme CSS variables to <html> element and persist to localStorage */
export function applyTheme(primary: string, dark: string, light: string) {
  const root = document.documentElement;
  root.style.setProperty("--color-primary", primary, "important");
  root.style.setProperty("--color-primary-dark", dark, "important");
  root.style.setProperty("--color-primary-light", light, "important");
  // Persist to localStorage so it survives page reload
  saveLocalConfig({ primary, dark, light });
}

export default function ThemeProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  useEffect(() => {
    const supabase = createClient();

    // 1. Apply from localStorage instantly (sync, no flash)
    const saved = readLocalConfig();
    if (saved?.primary) {
      applyTheme(saved.primary, saved.dark, saved.light);
    }

    // 2. Fetch theme from DB on mount (backup, overwrites localStorage)
    supabase
      .from("app_config")
      .select("theme_color, theme_dark, theme_light")
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          applyTheme(
            data.theme_color || "#3b8a6e",
            data.theme_dark || "#2d6e57",
            data.theme_light || "#d4ede3"
          );
        }
      });

    // Listen for live theme updates from settings page
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.theme) {
        applyTheme(detail.theme.primary, detail.theme.dark, detail.theme.light);
      } else if (detail?.themeColor && detail?.themeDark && detail?.themeLight) {
        applyTheme(detail.themeColor, detail.themeDark, detail.themeLight);
      }
    };
    window.addEventListener("site-config-changed", handler);

    // Block finger zoom (pinch & double-tap) across the whole app.
    // Done in an effect instead of an inline <script> in the React tree.
    const blockZoom = (e: TouchEvent) => {
      if (e.touches && e.touches.length > 1) e.preventDefault();
    };
    const blockGesture = (e: Event) => e.preventDefault();
    const blockCtrl = (e: KeyboardEvent) => {
      if (
        e.ctrlKey &&
        (e.key === "+" || e.key === "-" || e.key === "=" || e.key === "0")
      ) {
        e.preventDefault();
      }
    };
    const blockWheel = (e: WheelEvent) => {
      if (e.ctrlKey) e.preventDefault();
    };

    document.addEventListener("touchmove", blockZoom, { passive: false });
    document.addEventListener("gesturestart", blockGesture, { passive: false });
    document.addEventListener("gesturechange", blockGesture, { passive: false });
    document.addEventListener("gestureend", blockGesture, { passive: false });
    document.addEventListener("wheel", blockWheel, { passive: false });
    document.addEventListener("keydown", blockCtrl);

    // Register the service worker for PWA install & offline support.
    const registerServiceWorker = () => {
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.register("/sw.js").catch(() => {});
      }
    };
    if (document.readyState === "complete") {
      registerServiceWorker();
    } else {
      window.addEventListener("load", registerServiceWorker);
    }

    return () => {
      window.removeEventListener("site-config-changed", handler);
      document.removeEventListener("touchmove", blockZoom);
      document.removeEventListener("gesturestart", blockGesture);
      document.removeEventListener("gesturechange", blockGesture);
      document.removeEventListener("gestureend", blockGesture);
      document.removeEventListener("wheel", blockWheel);
      document.removeEventListener("keydown", blockCtrl);
      window.removeEventListener("load", registerServiceWorker);
    };
  }, []);

  return <>{children}</>;
}
