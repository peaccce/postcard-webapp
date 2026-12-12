import { apiError, handleApiError, isSameOriginMutation } from "@/lib/api/response";
import { createPhotoReadUrl, findLatestPublicLink, findPostcardForEditing, toPostcardResponse } from "@/lib/postcards/server";
import { parsePostcardPatch, readEditToken } from "@/lib/postcards/validation";
import { POSTCARD_PHOTO_BUCKET, createSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase/server";

type PostcardRouteContext = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: PostcardRouteContext) {
  if (!isSupabaseConfigured()) return apiError("Supabase 尚未配置。", 503);
  const editToken = readEditToken(request);
  if (!editToken) return apiError("缺少编辑凭证。", 401);

  try {
    const { id } = await context.params;
    const postcard = await findPostcardForEditing(id, editToken);
    if (!postcard) return apiError("没有找到可编辑的明信片。", 404);
    const photoUrl = await createPhotoReadUrl(postcard.photo_path);
    const stampImageUrl = await createPhotoReadUrl(postcard.stamp_design?.imagePath || null);
    const link = await findLatestPublicLink(id);
    return Response.json({ postcard: toPostcardResponse(postcard, photoUrl, link, stampImageUrl) });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request, context: PostcardRouteContext) {
  if (!isSameOriginMutation(request)) return apiError("不允许跨站修改草稿。", 403);
  if (!isSupabaseConfigured()) return apiError("Supabase 尚未配置。", 503);
  const editToken = readEditToken(request);
  if (!editToken) return apiError("缺少编辑凭证。", 401);

  try {
    const { id } = await context.params;
    const postcard = await findPostcardForEditing(id, editToken);
    if (!postcard) return apiError("没有找到可编辑的明信片。", 404);
    if (postcard.status !== "draft") return apiError("已发布的明信片不能继续编辑。", 409);

    const patch = parsePostcardPatch(await request.json());
    if (!patch) return apiError("没有可保存的有效内容。", 400);
    if (typeof patch.photo_path === "string" && patch.photo_path && !patch.photo_path.startsWith(`${id}/`)) {
      return apiError("图片路径无效。", 400);
    }
    const stampDesign = patch.stamp_design as { imagePath?: unknown } | undefined;
    if (typeof stampDesign?.imagePath === "string" && !stampDesign.imagePath.startsWith(`${id}/stamps/`)) {
      return apiError("邮票图片路径无效。", 400);
    }

    const supabase = createSupabaseAdmin();
    const { data, error } = await supabase.from("postcards").update(patch).eq("id", id).select("*").single();
    if (error) throw error;
    if (postcard.photo_path && postcard.photo_path !== data.photo_path) {
      const { error: removeError } = await supabase.storage.from(POSTCARD_PHOTO_BUCKET).remove([postcard.photo_path]);
      if (removeError) console.error(removeError);
    }
    const photoUrl = await createPhotoReadUrl(data.photo_path);
    const stampImageUrl = await createPhotoReadUrl(data.stamp_design?.imagePath || null);
    return Response.json({ postcard: toPostcardResponse(data, photoUrl, undefined, stampImageUrl) });
  } catch (error) {
    return handleApiError(error);
  }
}
