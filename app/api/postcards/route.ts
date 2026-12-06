import { apiError, handleApiError, isSameOriginMutation } from "@/lib/api/response";
import { createAccessToken, createPublicSlug, hashAccessToken } from "@/lib/postcards/tokens";
import { createSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return apiError("不允许跨站创建草稿。", 403);
  if (!isSupabaseConfigured()) return apiError("Supabase 尚未配置。", 503);

  try {
    const editToken = createAccessToken();
    const supabase = createSupabaseAdmin();
    const { data, error } = await supabase
      .from("postcards")
      .insert({
        public_slug: createPublicSlug(),
        edit_token_hash: hashAccessToken(editToken),
        front_caption: "把这一刻，寄给你",
        message: "在这里写下想说的话。",
      })
      .select("id, public_slug, status, created_at, updated_at")
      .single();

    if (error) throw error;

    return Response.json(
      {
        postcard: {
          id: data.id,
          publicSlug: data.public_slug,
          status: data.status,
          createdAt: data.created_at,
          updatedAt: data.updated_at,
        },
        editToken,
      },
      { status: 201 },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
