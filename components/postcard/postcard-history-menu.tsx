"use client";

import { useEffect, useState } from "react";
import {
  POSTCARD_HISTORY_EVENT,
  activateHistoryEntry,
  readPostcardHistory,
  type LocalPostcardHistoryEntry,
} from "@/lib/postcards/local-history";

const statusLabel = { draft: "草稿", published: "已寄出", revoked: "已撤回" } as const;

export function PostcardHistoryMenu() {
  const [open, setOpen] = useState(false);
  const [history, setHistory] = useState<LocalPostcardHistoryEntry[]>([]);

  useEffect(() => {
    const refresh = () => setHistory(readPostcardHistory());
    refresh();
    window.addEventListener(POSTCARD_HISTORY_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(POSTCARD_HISTORY_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  function continueEditing(entry: LocalPostcardHistoryEntry) {
    activateHistoryEntry(entry);
    window.location.reload();
  }

  return (
    <div className="relative justify-self-end">
      <button type="button" onClick={() => setOpen((value) => !value)} aria-expanded={open} className="min-h-11 whitespace-nowrap rounded-full px-2 text-right text-xs font-semibold text-ink-muted transition-colors hover:text-ink">
        <span className="sm:hidden">历史</span><span className="hidden sm:inline">草稿与历史</span>
      </button>
      {open ? (
        <div className="absolute right-0 top-full z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-ink/10 bg-[#fffaf2] p-3 text-left shadow-[0_18px_55px_rgba(49,43,37,0.18)]">
          <div className="flex items-center justify-between px-2 py-1"><p className="font-semibold">我的明信片</p><span className="text-xs text-ink-soft">仅保存在当前浏览器</span></div>
          {history.length ? (
            <ul className="mt-2 max-h-80 space-y-2 overflow-y-auto">
              {history.map((entry) => (
                <li key={entry.id} className="rounded-xl border border-ink/10 bg-white/45 p-3">
                  <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="truncate text-sm font-semibold">{entry.recipientName ? `给 ${entry.recipientName}` : entry.frontCaption || "未命名明信片"}</p><p className="mt-1 text-xs text-ink-soft">{new Date(entry.updatedAt).toLocaleString("zh-CN")}</p></div><span className="shrink-0 rounded-full bg-post-red/8 px-2 py-1 text-[11px] font-semibold text-post-red">{statusLabel[entry.status]}</span></div>
                  <div className="mt-3 flex gap-2">
                    {entry.status === "draft" ? <button type="button" onClick={() => continueEditing(entry)} className="button-secondary min-h-11 flex-1 px-3 text-xs">继续编辑</button> : null}
                    {entry.publicSlug ? <a href={`/p/${entry.publicSlug}`} target="_blank" rel="noreferrer" className="button-secondary min-h-11 flex-1 px-3 text-xs">{entry.status === "revoked" ? "查看撤回页" : "查看明信片"}</a> : null}
                    {entry.status !== "draft" ? <button type="button" onClick={() => continueEditing(entry)} className="button-secondary min-h-11 flex-1 px-3 text-xs">管理</button> : null}
                  </div>
                  {entry.revokedSlugs?.length && entry.status === "published" ? <div className="mt-2 text-xs text-ink-soft">曾撤回的链接：{entry.revokedSlugs.map((slug) => <a key={slug} href={`/p/${slug}`} target="_blank" rel="noreferrer" className="ml-2 underline underline-offset-2">查看</a>)}</div> : null}
                </li>
              ))}
            </ul>
          ) : <p className="px-2 py-8 text-center text-sm text-ink-soft">还没有可显示的明信片。</p>}
        </div>
      ) : null}
    </div>
  );
}
