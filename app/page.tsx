import Image from "next/image";
import Link from "next/link";

const steps = [
  { label: "选择照片", description: "放进一张想分享的风景，或留住某个日常瞬间。" },
  { label: "写下心意", description: "像写纸质明信片一样，认真留下一段话。" },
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
    <main className="home-paper min-h-screen overflow-hidden">
      <section id="top" className="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-10 px-4 pb-16 pt-8 sm:gap-12 sm:px-8 sm:pb-20 sm:pt-16 lg:grid-cols-[0.88fr_1.12fr] lg:gap-16 lg:px-10 lg:pb-28 lg:pt-20">
        <div className="relative z-10 max-w-xl">
          <p className="mb-5 flex items-center gap-2 text-sm font-medium tracking-[0.14em] text-post-red"><span className="h-px w-7 bg-current" />把路上的片刻，认真收好</p>
          <h1 className="text-balance text-[clamp(2.25rem,11.5vw,2.75rem)] font-semibold leading-[1.12] tracking-[-0.045em] text-ink sm:text-6xl lg:text-[4.25rem]">一张有温度的<br />电子明信片</h1>
          <p className="mt-6 max-w-lg text-pretty text-base leading-8 text-ink-muted sm:text-lg sm:leading-9">选一张照片，写几句真心话。让一次轻轻的问候，替你抵达远方。</p>
          <div className="mt-8 flex flex-col gap-3 sm:mt-9 sm:flex-row sm:items-center">
            <Link href="/create" className="button-primary w-full sm:w-auto">开始制作<SparkIcon /></Link>
            <a href="#how-it-works" className="button-secondary w-full sm:w-auto">看看怎么做<ArrowDownIcon /></a>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-[620px] px-1 py-3 sm:px-0 sm:py-5 lg:py-10" aria-label="电子明信片正反面叠放预览">
          <div className="absolute -left-16 top-1/2 h-48 w-48 -translate-y-1/2 rounded-full bg-post-red/8 blur-3xl" />
          <div className="home-postcard-stack home-art-stack">
            <div className="home-letter-layer absolute right-[1%] top-0 aspect-[1.42/1] w-[82%] overflow-hidden" aria-hidden="true">
              <div className="absolute inset-[7%] border border-ink/10">
                <p className="absolute -left-[2%] top-[4%] font-serif text-[13cqw] leading-none text-ink/[.045]">途中</p>
                <p className="absolute right-[7%] top-[11%] text-[1.15cqw] tracking-[.32em] text-post-red/70">POSTCARD / 024</p>
                <div className="absolute right-[7%] top-[24%] h-px w-[34%] bg-post-red/35" />
                <p className="absolute right-[7%] top-[29%] font-serif text-[2cqw] italic leading-[1.8] text-ink-muted/70">落日很慢，<br />浪声也很轻。</p>
                <div className="postmark absolute bottom-[9%] right-[8%] opacity-45"><span>沿途邮局</span><span className="postmark-meta tracking-[0.18em]">DEC · 03</span></div>
              </div>
            </div>

            <figure className="home-photo-postcard home-art-photo relative z-10 aspect-[1.3/1] w-[76%] overflow-hidden bg-[#fffdf8] p-[1.4%]">
              <div className="relative h-full overflow-hidden bg-[#83827c]">
                <Image src="/images/coastal-sunset-postcard.png" alt="海边落日" fill priority sizes="(max-width: 1024px) 90vw, 560px" className="home-postcard-photo object-cover" />
                <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(42,50,51,.04),rgba(42,46,45,.23))]" />
                <figcaption className="absolute inset-y-0 left-0 flex w-[25%] flex-col justify-between bg-[#efe9de]/88 px-[7%] py-[8%] backdrop-blur-[1px]">
                  <span className="text-[1.05cqw] tracking-[.28em] text-post-red">FROM<br />THE COAST</span>
                  <span className="font-serif text-[2.35cqw] leading-[1.55] text-ink [writing-mode:vertical-rl]">海风经过这里</span>
                  <span className="text-[.9cqw] tracking-[.18em] text-ink-soft">03 / 12</span>
                </figcaption>
              </div>
            </figure>
            <svg className="home-art-line pointer-events-none absolute inset-0 z-20 h-full w-full overflow-visible" viewBox="0 0 620 480" aria-hidden="true">
              <path d="M72 385C188 332 274 350 366 287C440 236 465 149 558 118" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
              <circle cx="72" cy="385" r="4" fill="currentColor" />
              <circle cx="558" cy="118" r="4" fill="#f4f1e9" stroke="currentColor" strokeWidth="1.4" />
            </svg>
            <span className="absolute bottom-[12%] right-[2%] z-30 text-[.62rem] tracking-[.28em] text-post-red/75 [writing-mode:vertical-rl]">A MOMENT ALONG THE WAY</span>
          </div>
          <div className="absolute bottom-[4%] left-[8%] -z-10 h-20 w-[84%] rounded-full bg-ink/15 blur-2xl" />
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
        <p>电子明信片 · 把路上的片刻认真收好</p><p>Made for small, meaningful moments.</p>
      </footer>
    </main>
  );
}
