import { apiError, handleApiError, isSameOriginMutation } from "@/lib/api/response";
import { findPostcardForEditing } from "@/lib/postcards/server";
import { readEditToken } from "@/lib/postcards/validation";
import { createSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase/server";

export const runtime = "nodejs";

type PublishRouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: PublishRouteContext) {
  if (!isSameOriginMutation(request)) return apiError("不允许跨站发布明信片。", 403);
  if (!isSupabaseConfigured()) return apiError("Supabase 尚未配置。", 503);
  const editToken = readEditToken(request);
  if (!editToken) return apiError("缺少编辑凭证。", 401);

  try {
    const { id } = await context.params;
    const postcard = await findPostcardForEditing(id, editToken);
    if (!postcard) return apiError("没有找到可发布的明信片。", 404);
    if (postcard.status === "published") {
      return Response.json({ publicSlug: postcard.public_slug, status: postcard.status });
    }

    const supabase = createSupabaseAdmin();
    const { data, error } = await supabase
      .from("postcards")
      .update({ status: "published", published_at: new Date().toISOString() })
      .eq("id", id)
      .select("public_slug, status, published_at")
      .single();

    if (error) throw error;
    return Response.json({ publicSlug: data.public_slug, status: data.status, publishedAt: data.published_at });
  } catch (error) {
    return handleApiError(error);
  }
}
