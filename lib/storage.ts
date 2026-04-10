import { LuckyFishEvent } from "@/lib/types";

const STORAGE_KEY = "luckyfish.mvp.event";

export function loadEvent() {
  if (typeof window === "undefined") {
    return null;
  }

  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw) as LuckyFishEvent;
  } catch {
    return null;
  }
}

export function saveEvent(event: LuckyFishEvent) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(event));
}

export function clearEvent() {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.removeItem(STORAGE_KEY);
}
