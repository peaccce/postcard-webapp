import { apiError, handleApiError } from "@/lib/api/response";
import { createPhotoReadUrl, findPublishedPostcard, toPostcardResponse } from "@/lib/postcards/server";
import { isSupabaseConfigured } from "@/lib/supabase/server";

type PublicPostcardRouteContext = { params: Promise<{ slug: string }> };

export async function GET(_request: Request, context: PublicPostcardRouteContext) {
  if (!isSupabaseConfigured()) return apiError("Supabase 尚未配置。", 503);

  try {
    const { slug } = await context.params;
    const result = await findPublishedPostcard(slug);
    if (!result) return apiError("这张明信片不存在或尚未发布。", 404);
    if (result.link.status === "revoked") return apiError("这张明信片已经被寄件人撤回。", 410);
    const postcard = result.postcard;
    if (!postcard) return apiError("这张明信片不存在或尚未发布。", 404);
    const photoUrl = await createPhotoReadUrl(postcard.photo_path);
    const stampImageUrl = await createPhotoReadUrl(postcard.stamp_design?.imagePath || null);
    return Response.json({ postcard: toPostcardResponse(postcard, photoUrl, result.link, stampImageUrl) });
  } catch (error) {
    return handleApiError(error);
  }
}
