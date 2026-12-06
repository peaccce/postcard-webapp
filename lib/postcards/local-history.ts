import type { PersistedPostcard } from "@/types/postcard";

export const ACTIVE_DRAFT_STORAGE_KEY = "postcard-webapp:draft-access";
export const POSTCARD_HISTORY_STORAGE_KEY = "postcard-webapp:history";
export const POSTCARD_HISTORY_EVENT = "postcard-history-updated";

export type LocalPostcardStatus = "draft" | "published" | "revoked";

export interface LocalPostcardHistoryEntry {
  id: string;
  editToken: string;
  publicSlug: string | null;
  revokedSlugs: string[];
  status: LocalPostcardStatus;
  recipientName: string;
  frontCaption: string;
  createdAt: string;
  updatedAt: string;
}

export function readPostcardHistory() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(POSTCARD_HISTORY_STORAGE_KEY) || "[]") as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((entry): entry is LocalPostcardHistoryEntry => {
      if (!entry || typeof entry !== "object") return false;
      const item = entry as Partial<LocalPostcardHistoryEntry>;
      return typeof item.id === "string" && typeof item.editToken === "string";
    });
  } catch {
    return [];
  }
}

export function upsertPostcardHistory(entry: LocalPostcardHistoryEntry) {
  const current = readPostcardHistory();
  const existing = current.find((item) => item.id === entry.id);
  const merged = {
    ...existing,
    ...entry,
    createdAt: existing?.createdAt || entry.createdAt,
    revokedSlugs: Array.from(new Set([...(existing?.revokedSlugs || []), ...(entry.revokedSlugs || [])])),
  };
  const history = current.filter((item) => item.id !== entry.id);
  history.unshift(merged);
  window.localStorage.setItem(POSTCARD_HISTORY_STORAGE_KEY, JSON.stringify(history.slice(0, 100)));
  window.dispatchEvent(new Event(POSTCARD_HISTORY_EVENT));
}

export function historyEntryFromPostcard(postcard: PersistedPostcard, editToken: string): LocalPostcardHistoryEntry {
  return {
    id: postcard.id,
    editToken,
    publicSlug: postcard.publicSlug || null,
    revokedSlugs: postcard.linkStatus === "revoked" && postcard.publicSlug ? [postcard.publicSlug] : [],
    status: postcard.linkStatus === "revoked" ? "revoked" : postcard.status,
    recipientName: postcard.recipientName,
    frontCaption: postcard.frontCaption,
    createdAt: postcard.createdAt,
    updatedAt: postcard.updatedAt,
  };
}

export function activateHistoryEntry(entry: LocalPostcardHistoryEntry) {
  window.localStorage.setItem(ACTIVE_DRAFT_STORAGE_KEY, JSON.stringify({ id: entry.id, editToken: entry.editToken }));
}
