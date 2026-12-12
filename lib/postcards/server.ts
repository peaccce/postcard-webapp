import "server-only";

import { POSTCARD_PHOTO_BUCKET, createSupabaseAdmin } from "@/lib/supabase/server";
import { accessTokenMatches } from "@/lib/postcards/tokens";
import type { HandwritingStroke, MessageMode, StampDesign } from "@/types/postcard";

export interface PostcardRecord {
  id: string;
  public_slug: string;
  edit_token_hash: string;
  status: "draft" | "published";
  editor_stage: "front" | "back" | "preview";
  layout_orientation: "landscape" | "portrait";
  photo_path: string | null;
  photo_name: string | null;
  photo_type: string | null;
  front_caption: string;
  message: string;
  message_mode: MessageMode;
  handwriting: HandwritingStroke[];
  stamp_design: StampDesign;
  sender_name: string;
  recipient_name: string;
  published_at: string | null;
  opened_at: string | null;
  open_count: number;
  created_at: string;
  updated_at: string;
}

export interface PostcardPublicLinkRecord {
  postcard_id: string;
  public_slug: string;
  status: "active" | "revoked";
  created_at: string;
  revoked_at: string | null;
}

export async function findPostcardForEditing(id: string, editToken: string) {
  const supabase = createSupabaseAdmin();
  const { data, error } = await supabase.from("postcards").select("*").eq("id", id).maybeSingle();

  if (error) throw error;
  const postcard = data as PostcardRecord | null;
  if (!postcard || !accessTokenMatches(editToken, postcard.edit_token_hash)) return null;
  return postcard;
}

export async function createPhotoReadUrl(photoPath: string | null) {
  if (!photoPath) return null;
  const supabase = createSupabaseAdmin();
  const { data, error } = await supabase.storage.from(POSTCARD_PHOTO_BUCKET).createSignedUrl(photoPath, 60 * 60);
  if (error) throw error;
  return data.signedUrl;
}

export async function findPublishedPostcard(publicSlug: string) {
  const supabase = createSupabaseAdmin();
  const { data: linkData, error: linkError } = await supabase
    .from("postcard_public_links")
    .select("postcard_id, public_slug, status, created_at, revoked_at")
    .eq("public_slug", publicSlug)
    .maybeSingle();
  if (linkError) throw linkError;
  const link = linkData as PostcardPublicLinkRecord | null;
  if (!link) return null;
  if (link.status === "revoked") return { link, postcard: null };

  const { data, error } = await supabase.from("postcards").select("*").eq("id", link.postcard_id).eq("status", "published").maybeSingle();
  if (error) throw error;
  return { link, postcard: data as PostcardRecord | null };
}

export async function findLatestPublicLink(postcardId: string) {
  const supabase = createSupabaseAdmin();
  const { data, error } = await supabase
    .from("postcard_public_links")
    .select("postcard_id, public_slug, status, created_at, revoked_at")
    .eq("postcard_id", postcardId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data as PostcardPublicLinkRecord | null;
}

export async function markPostcardOpened(id: string) {
  const supabase = createSupabaseAdmin();
  const { error } = await supabase.rpc("mark_postcard_opened", { p_id: id });
  if (error) throw error;
}

export function toPostcardResponse(postcard: PostcardRecord, photoUrl: string | null, link?: PostcardPublicLinkRecord | null, stampImageUrl?: string | null) {
  const stamp = postcard.stamp_design && typeof postcard.stamp_design === "object"
    ? { ...postcard.stamp_design, imageUrl: stampImageUrl || undefined }
    : { template: "classic" as const, topText: "POSTCARD", mainText: "24", bottomText: "MOMENTS", postmark: { applied: false, text: "想念邮局", date: "", color: "red" as const } };
  stamp.postmark ||= { applied: false, text: "想念邮局", date: "", color: "red" };
  return {
    id: postcard.id,
    publicSlug: link?.public_slug || postcard.public_slug,
    status: postcard.status,
    linkStatus: link?.status || null,
    stage: postcard.editor_stage,
    layout: postcard.layout_orientation || "landscape",
    photo: postcard.photo_path
      ? {
          name: postcard.photo_name || "postcard-photo",
          type: postcard.photo_type || "image/unknown",
          storagePath: postcard.photo_path,
          objectUrl: photoUrl,
        }
      : null,
    frontCaption: postcard.front_caption,
    message: postcard.message,
    messageMode: postcard.message_mode || "text",
    handwriting: Array.isArray(postcard.handwriting) ? postcard.handwriting : [],
    stamp,
    senderName: postcard.sender_name,
    recipientName: postcard.recipient_name,
    publishedAt: postcard.published_at,
    openedAt: postcard.opened_at,
    openCount: postcard.open_count,
    createdAt: postcard.created_at,
    updatedAt: postcard.updated_at,
  };
}
