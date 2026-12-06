import { apiError, handleApiError, isSameOriginMutation } from "@/lib/api/response";
import { findLatestPublicLink, findPostcardForEditing } from "@/lib/postcards/server";
import { createPublicSlug } from "@/lib/postcards/tokens";
import { readEditToken } from "@/lib/postcards/validation";
import { createSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase/server";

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
    const supabase = createSupabaseAdmin();
    const latestLink = await findLatestPublicLink(id);
    if (latestLink?.status === "active") {
      return Response.json({ publicSlug: latestLink.public_slug, status: postcard.status, linkStatus: "active" });
    }

    const publicSlug = latestLink ? createPublicSlug() : postcard.public_slug;
    const now = new Date().toISOString();
    const { error: postcardError } = await supabase
      .from("postcards")
      .update({ status: "published", published_at: now, public_slug: publicSlug })
      .eq("id", id)
      .select("id")
      .single();

    if (postcardError) throw postcardError;
    const { error: linkError } = await supabase.from("postcard_public_links").insert({ postcard_id: id, public_slug: publicSlug, status: "active" });
    if (linkError) throw linkError;

    return Response.json({ publicSlug, status: "published", linkStatus: "active", publishedAt: now });
  } catch (error) {
    return handleApiError(error);
  }
}
