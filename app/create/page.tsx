import type { Metadata } from "next";
import Link from "next/link";
import { PostcardFrontWorkspace } from "@/components/postcard/postcard-front-workspace";
import { PostcardHistoryMenu } from "@/components/postcard/postcard-history-menu";
import { defaultPostcardDraft } from "@/lib/postcard-defaults";

export const metadata: Metadata = {
  title: "制作明信片｜电子明信片",
  description: "选择照片，写下心意，制作属于你的电子明信片。",
};

function ArrowLeftIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4" fill="none">
      <path d="M16 10H4m0 0 4-4m-4 4 4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function CreatePage() {
  return (
    <main className="paper-studio min-h-screen text-ink">
      <header className="border-b border-ink/10 bg-paper/80 backdrop-blur-sm">
        <div className="mx-auto grid w-full max-w-6xl grid-cols-[minmax(2.75rem,1fr)_auto_minmax(2.75rem,1fr)] items-center px-4 py-3 sm:px-8 sm:py-4 lg:px-10">
          <Link href="/" className="inline-flex min-h-11 min-w-11 items-center gap-2 justify-self-start whitespace-nowrap text-sm font-semibold text-ink-muted transition-colors hover:text-ink">
            <ArrowLeftIcon />
            <span className="hidden min-[375px]:inline">返回首页</span>
          </Link>
          <p className="whitespace-nowrap text-center text-sm font-semibold tracking-[0.08em] text-ink sm:tracking-[0.12em]">电子明信片</p>
          <PostcardHistoryMenu />
        </div>
      </header>

      <div className="mx-auto w-full max-w-6xl px-4 pb-20 pt-8 sm:px-8 sm:pt-14 lg:px-10 lg:pb-24">
        <div className="max-w-2xl">
          <p className="eyebrow">制作明信片</p>
          <h1 className="mt-3 text-[1.75rem] font-semibold tracking-[-0.035em] min-[375px]:text-3xl sm:text-4xl sm:tracking-[-0.04em]">
            <span className="block sm:inline">把这一刻，慢慢</span>
            <span className="block sm:inline">写成一张明信片</span>
          </h1>
          <p className="mt-4 text-base leading-8 text-ink-muted">选择横版或竖版，组合照片与文字，制作属于你的明信片。</p>
        </div>

        <PostcardFrontWorkspace initialDraft={defaultPostcardDraft} />
      </div>
    </main>
  );
}
