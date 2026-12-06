import "server-only";

import { POSTCARD_PHOTO_BUCKET, createSupabaseAdmin } from "@/lib/supabase/server";
import { accessTokenMatches } from "@/lib/postcards/tokens";

export interface PostcardRecord {
  id: string;
  public_slug: string;
  edit_token_hash: string;
  status: "draft" | "published";
  editor_stage: "front" | "back" | "preview";
  photo_path: string | null;
  photo_name: string | null;
  photo_type: string | null;
  front_caption: string;
  message: string;
  sender_name: string;
  recipient_name: string;
  published_at: string | null;
  opened_at: string | null;
  open_count: number;
  created_at: string;
  updated_at: string;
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
  const { data, error } = await supabase
    .from("postcards")
    .select("*")
    .eq("public_slug", publicSlug)
    .eq("status", "published")
    .maybeSingle();
  if (error) throw error;
  return data as PostcardRecord | null;
}

export async function markPostcardOpened(id: string) {
  const supabase = createSupabaseAdmin();
  const { error } = await supabase.rpc("mark_postcard_opened", { p_id: id });
  if (error) throw error;
}

export function toPostcardResponse(postcard: PostcardRecord, photoUrl: string | null) {
  return {
    id: postcard.id,
    publicSlug: postcard.public_slug,
    status: postcard.status,
    stage: postcard.editor_stage,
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
    senderName: postcard.sender_name,
    recipientName: postcard.recipient_name,
    publishedAt: postcard.published_at,
    openedAt: postcard.opened_at,
    openCount: postcard.open_count,
    createdAt: postcard.created_at,
    updatedAt: postcard.updated_at,
  };
}
