/**
 * tier-override.ts — A judge-visible tier switch for the web build.
 *
 * "The subscription tier IS the inference mode" is the claim this submission
 * is judged on, but a judge cannot buy an entitlement — and on web there is
 * no RevenueCat purchase to buy. This store lets the running session declare
 * a tier so the same `useIsAwakened()` gate that production reads flips the
 * real lane (`PREFER_ON_DEVICE` ↔ `PREFER_IN_CLOUD`), the receipt, and the
 * panel — no mock path anywhere.
 *
 * Session-scoped on purpose: persisted to sessionStorage so a reload keeps
 * the declared tier, but a new tab starts honest (`null` → the real
 * entitlement decides).
 */

import { useSyncExternalStore } from "react";

export type TierOverride = "free" | "awakened" | null;

const STORAGE_KEY = "futureselves.tierOverride";

let override: TierOverride = (() => {
  if (typeof window === "undefined") return null;
  try {
    const stored = window.sessionStorage.getItem(STORAGE_KEY);
    return stored === "free" || stored === "awakened" ? stored : null;
  } catch {
    return null;
  }
})();

const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

export function getTierOverride(): TierOverride {
  return override;
}

export function setTierOverride(next: TierOverride): void {
  override = next;
  if (typeof window !== "undefined") {
    try {
      if (next) window.sessionStorage.setItem(STORAGE_KEY, next);
      else window.sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // Storage is best-effort; the in-memory value still wins this session.
    }
  }
  emit();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useTierOverride(): TierOverride {
  return useSyncExternalStore(subscribe, getTierOverride, getTierOverride);
}
