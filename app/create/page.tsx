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
    <main className="min-h-screen bg-paper text-ink">
      <header className="border-b border-ink/10 bg-paper/90">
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
          <p className="mt-4 text-base leading-8 text-ink-muted">从正面开始，依次完成照片、文字和最终检查，制作属于你的明信片。</p>
        </div>

        <PostcardFrontWorkspace initialDraft={defaultPostcardDraft} />

        <section className="mt-8 grid gap-3 sm:grid-cols-3" aria-label="后续制作阶段">
          {[
            { number: "01", label: "正面", description: "选择照片与正面短句" },
            { number: "02", label: "反面", description: "写下正文与署名" },
            { number: "03", label: "预览", description: "检查明信片的正反面" },
          ].map((stage) => (
            <div key={stage.number} className="rounded-2xl border border-ink/10 bg-white/30 p-5">
              <p className="font-serif text-lg italic text-post-red/70">{stage.number}</p>
              <h2 className="mt-3 font-semibold">{stage.label}</h2>
              <p className="mt-1 text-sm leading-6 text-ink-muted">{stage.description}</p>
            </div>
          ))}
        </section>
      </div>
    </main>
  );
}
