import Link from "next/link";

const steps = [
  { label: "选择照片", description: "放进一张想分享的风景，或留住某个日常瞬间。" },
  { label: "写下心意", description: "写下想说的话，点一下邮票，就能自定义邮票和邮戳。" },
  { label: "预览分享", description: "确认正反两面，让这份问候以最舒服的样子抵达。" },
];

function SparkIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none">
      <path d="M12 2.75c.6 5.75 3.5 8.65 9.25 9.25-5.75.6-8.65 3.5-9.25 9.25C11.4 15.5 8.5 12.6 2.75 12 8.5 11.4 11.4 8.5 12 2.75Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

function ArrowDownIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4" fill="none">
      <path d="M10 3v12m0 0 4-4m-4 4-4-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function Home() {
  return (
    <main className="home-original min-h-screen overflow-hidden">
      <section id="top" className="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-10 px-4 pb-16 pt-8 sm:gap-12 sm:px-8 sm:pb-20 sm:pt-16 lg:grid-cols-[0.88fr_1.12fr] lg:gap-16 lg:px-10 lg:pb-28 lg:pt-20">
        <div className="relative z-10 max-w-xl">
          <p className="mb-5 flex items-center gap-2 text-sm font-medium tracking-[0.14em] text-post-red"><span className="h-px w-7 bg-current" />把路上的片刻，认真收好</p>
          <h1 className="text-balance text-[clamp(2.25rem,11.5vw,2.75rem)] font-semibold leading-[1.12] tracking-[-0.045em] text-ink sm:text-6xl lg:text-[4.25rem]">一张有温度的<br />电子明信片</h1>
          <p className="mt-6 max-w-lg text-pretty text-base leading-8 text-ink-muted sm:text-lg sm:leading-9">选一张照片，写几句真心话。让一次轻轻的问候，替你抵达远方。</p>
          <div className="mt-8 flex flex-col gap-3 sm:mt-9 sm:flex-row sm:items-center">
            <Link href="/create" className="button-primary w-full sm:w-auto">开始制作<SparkIcon /></Link>
            <a href="#how-it-works" className="button-secondary w-full sm:w-auto">看看怎么做<ArrowDownIcon /></a>
          </div>
          <p className="mt-4 text-center text-xs font-medium leading-6 tracking-[0.04em] text-ink-soft sm:text-left sm:text-sm">
            无需注册 · 邮票和邮戳可自定义 · 对方打开链接即可阅读
          </p>
        </div>

        <div className="relative mx-auto w-full max-w-[620px] px-1 py-3 sm:px-0 sm:py-5 lg:py-10" aria-label="电子明信片效果预览">
          <div className="absolute -left-16 top-1/2 h-48 w-48 -translate-y-1/2 rounded-full bg-post-red/8 blur-3xl" />
          <div className="home-postcard-float">
            <div className="postcard home-postcard-tilt relative aspect-[1.48/1] w-full overflow-hidden">
              <div className="postcard-frame flex flex-col justify-between border border-ink/10">
                <div className="postcard-row flex items-start justify-between">
                  <div><p className="postcard-kicker font-semibold text-post-red">ALONG THE WAY</p><p className="postcard-title font-serif italic text-ink">把沿途的风景寄给你</p></div>
                  <div className="stamp grid shrink-0 place-items-center"><div className="grid h-[84%] w-[84%] place-items-center border border-white/70 text-center text-paper"><span className="stamp-label tracking-[0.12em]">POSTCARD</span><span className="stamp-number font-serif italic">24</span><span className="stamp-meta tracking-[0.16em]">MOMENTS</span></div></div>
                </div>
                <div className="postcard-bottom flex items-end justify-between">
                  <div className="postcard-message max-w-[65%] text-ink-muted"><p>今天的落日很好看，</p><p>想把这一程的风景与你分享。</p></div>
                  <div className="postmark" aria-hidden="true"><span>沿途邮局</span><span className="postmark-meta tracking-[0.18em]">DEC · 03</span></div>
                </div>
              </div>
            </div>
          </div>
          <div className="absolute -bottom-1 left-5 -z-10 h-20 w-[88%] rotate-[-2deg] rounded-full bg-ink/15 blur-2xl" />
          <p className="mt-7 text-center text-xs tracking-[0.16em] text-ink-soft">收藏沿途，也分享沿途</p>
        </div>
      </section>

      <section id="how-it-works" className="border-y border-ink/10 bg-paper-deep/55">
        <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-8 sm:py-20 lg:px-10 lg:py-24">
          <div className="max-w-xl"><p className="eyebrow">简单三步</p><h2 className="mt-3 text-3xl font-semibold tracking-[-0.035em] text-ink sm:text-4xl">把想说的话，<br className="min-[360px]:hidden" />慢慢写下来</h2></div>
          <ol className="mt-12 grid gap-px overflow-hidden rounded-2xl border border-ink/10 bg-ink/10 md:grid-cols-3">
            {steps.map((step, index) => (
              <li key={step.label} className="bg-paper p-6 sm:p-8">
                <span className="font-serif text-2xl italic text-post-red/75">0{index + 1}</span>
                <h3 className="mt-7 text-lg font-semibold text-ink">{step.label}</h3>
                <p className="mt-2 text-[15px] leading-7 text-ink-muted">{step.description}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <footer className="mx-auto flex w-full max-w-6xl flex-col gap-3 border-t border-ink/10 px-4 py-8 text-sm text-ink-soft sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-10">
        <p>电子明信片 · 把路上的片刻认真收好</p><p>Made for moments along the way.</p>
      </footer>
    </main>
  );
}
