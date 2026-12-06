import { apiError, handleApiError, isSameOriginMutation } from "@/lib/api/response";
import { findLatestPublicLink, findPostcardForEditing } from "@/lib/postcards/server";
import { readEditToken } from "@/lib/postcards/validation";
import { createSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase/server";

type RevokeRouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RevokeRouteContext) {
  if (!isSameOriginMutation(request)) return apiError("不允许跨站撤回明信片。", 403);
  if (!isSupabaseConfigured()) return apiError("Supabase 尚未配置。", 503);
  const editToken = readEditToken(request);
  if (!editToken) return apiError("缺少编辑凭证。", 401);

  try {
    const { id } = await context.params;
    const postcard = await findPostcardForEditing(id, editToken);
    if (!postcard) return apiError("没有找到可管理的明信片。", 404);
    const link = await findLatestPublicLink(id);
    if (!link || link.status === "revoked") return apiError("这张明信片的链接已经撤回。", 409);

    const revokedAt = new Date().toISOString();
    const supabase = createSupabaseAdmin();
    const { error } = await supabase
      .from("postcard_public_links")
      .update({ status: "revoked", revoked_at: revokedAt })
      .eq("public_slug", link.public_slug)
      .eq("status", "active");
    if (error) throw error;
    return Response.json({ publicSlug: link.public_slug, linkStatus: "revoked", revokedAt });
  } catch (error) {
    return handleApiError(error);
  }
}
