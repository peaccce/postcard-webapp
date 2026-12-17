import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { PostcardViewer } from "@/components/postcard/postcard-front-workspace";
import { createPhotoReadUrl, findPublishedPostcard, markPostcardOpened, toPostcardResponse } from "@/lib/postcards/server";
import { isSupabaseConfigured } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "你收到一张电子明信片",
  description: "一封认真写下的电子明信片已经抵达。",
};

// This route reads request-time postcard data and records opens, so it cannot
// participate in Cache Components instant-navigation validation.
export const instant = false;

function ServiceUnavailable({ slug }: { slug: string }) {
  return (
    <main className="site-paper grid min-h-screen place-items-center px-4 text-ink">
      <section className="w-full max-w-lg rounded-3xl border border-ink/10 bg-white/45 p-8 text-center shadow-[0_16px_45px_rgba(49,43,37,0.06)]">
        <p className="eyebrow">明信片暂时没有送达</p>
        <h1 className="mt-3 text-2xl font-semibold tracking-[-0.03em]">连接刚刚中断了</h1>
        <p className="mt-4 text-sm leading-7 text-ink-muted">明信片内容没有丢失，请稍后重新打开或点击下面的按钮再试一次。</p>
        <Link href={`/p/${slug}`} className="button-primary mt-6">重新加载明信片</Link>
      </section>
    </main>
  );
}

export default async function ReceivedPostcardPage({ params }: { params: Promise<{ slug: string }> }) {
  await connection();
  if (!isSupabaseConfigured()) notFound();
  const { slug } = await params;
  let result: Awaited<ReturnType<typeof findPublishedPostcard>>;
  try {
    result = await findPublishedPostcard(slug);
  } catch (error) {
    console.error("Unable to load received postcard:", error);
    return <ServiceUnavailable slug={slug} />;
  }
  if (!result) notFound();
  if (result.link.status === "revoked") {
    return (
      <main className="site-paper grid min-h-screen place-items-center px-4 text-ink">
        <section className="w-full max-w-lg rounded-3xl border border-ink/10 bg-white/45 p-8 text-center shadow-[0_16px_45px_rgba(49,43,37,0.06)]">
          <p className="eyebrow">链接已撤回</p>
          <h1 className="mt-3 text-2xl font-semibold tracking-[-0.03em]">这张明信片已经被寄件人撤回</h1>
          <p className="mt-4 text-sm leading-7 text-ink-muted">这个分享链接已停止访问。已经看过或保存的内容无法从对方设备中收回。</p>
          <Link href="/" className="button-secondary mt-6">返回首页</Link>
        </section>
      </main>
    );
  }
  const postcard = result.postcard;
  if (!postcard) notFound();
  try {
    await markPostcardOpened(postcard.id);
  } catch {
    // Read tracking is best-effort and must never block the recipient view.
  }
  const [photoResult, stampImageResult] = await Promise.allSettled([
    createPhotoReadUrl(postcard.photo_path),
    createPhotoReadUrl(postcard.stamp_design?.imagePath || null),
  ]);
  const photoUrl = photoResult.status === "fulfilled" ? photoResult.value : null;
  const stampImageUrl = stampImageResult.status === "fulfilled" ? stampImageResult.value : null;
  const response = toPostcardResponse(postcard, photoUrl, result.link, stampImageUrl);
  const persistedPostcard = {
    ...response,
    photo: response.photo?.objectUrl ? { ...response.photo, objectUrl: response.photo.objectUrl } : null,
  };

  return (
    <main className="site-paper min-h-screen px-4 pb-16 text-ink sm:px-8 lg:px-10">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between py-4 sm:py-5">
        <Link href="/" className="inline-flex min-h-11 items-center text-sm font-semibold tracking-[0.12em] text-ink">电子明信片</Link>
        <span className="text-xs text-ink-soft">已送达</span>
      </header>
      <div className="mx-auto w-full max-w-6xl pt-6 sm:pt-10">
        <PostcardViewer postcard={persistedPostcard} />
      </div>
    </main>
  );
}
