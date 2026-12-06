import { apiError, handleApiError } from "@/lib/api/response";
import { createPhotoReadUrl, findPublishedPostcard, toPostcardResponse } from "@/lib/postcards/server";
import { isSupabaseConfigured } from "@/lib/supabase/server";

export const runtime = "nodejs";

type PublicPostcardRouteContext = { params: Promise<{ slug: string }> };

export async function GET(_request: Request, context: PublicPostcardRouteContext) {
  if (!isSupabaseConfigured()) return apiError("Supabase 尚未配置。", 503);

  try {
    const { slug } = await context.params;
    const postcard = await findPublishedPostcard(slug);
    if (!postcard) return apiError("这张明信片不存在或尚未发布。", 404);
    const photoUrl = await createPhotoReadUrl(postcard.photo_path);
    return Response.json({ postcard: toPostcardResponse(postcard, photoUrl) });
  } catch (error) {
    return handleApiError(error);
  }
}
