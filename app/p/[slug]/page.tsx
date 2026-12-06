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

export default async function ReceivedPostcardPage({ params }: { params: Promise<{ slug: string }> }) {
  await connection();
  if (!isSupabaseConfigured()) notFound();
  const { slug } = await params;
  const postcard = await findPublishedPostcard(slug);
  if (!postcard) notFound();
  try {
    await markPostcardOpened(postcard.id);
  } catch {
    // Read tracking is best-effort and must never block the recipient view.
  }
  const photoUrl = await createPhotoReadUrl(postcard.photo_path);
  const response = toPostcardResponse(postcard, photoUrl);
  const persistedPostcard = {
    ...response,
    photo: response.photo?.objectUrl ? { ...response.photo, objectUrl: response.photo.objectUrl } : null,
  };

  return (
    <main className="min-h-screen bg-paper px-4 pb-16 text-ink sm:px-8 lg:px-10">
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
