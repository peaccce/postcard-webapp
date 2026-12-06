import { randomUUID } from "node:crypto";
import { apiError, handleApiError, isSameOriginMutation } from "@/lib/api/response";
import { findPostcardForEditing } from "@/lib/postcards/server";
import { readEditToken, validatePhotoMetadata } from "@/lib/postcards/validation";
import { POSTCARD_PHOTO_BUCKET, createSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase/server";

export const runtime = "nodejs";

type PhotoUploadRouteContext = { params: Promise<{ id: string }> };

const extensions: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export async function POST(request: Request, context: PhotoUploadRouteContext) {
  if (!isSameOriginMutation(request)) return apiError("不允许跨站上传图片。", 403);
  if (!isSupabaseConfigured()) return apiError("Supabase 尚未配置。", 503);
  const editToken = readEditToken(request);
  if (!editToken) return apiError("缺少编辑凭证。", 401);

  try {
    const { id } = await context.params;
    const postcard = await findPostcardForEditing(id, editToken);
    if (!postcard) return apiError("没有找到可编辑的明信片。", 404);
    if (postcard.status !== "draft") return apiError("已发布的明信片不能更换图片。", 409);

    const metadata = validatePhotoMetadata(await request.json());
    if (!metadata) return apiError("图片格式或大小不符合要求。", 400);

    const path = `${id}/${randomUUID()}.${extensions[metadata.type]}`;
    const supabase = createSupabaseAdmin();
    const { data, error } = await supabase.storage
      .from(POSTCARD_PHOTO_BUCKET)
      .createSignedUploadUrl(path, { upsert: false });

    if (error) throw error;
    return Response.json({ path, token: data.token });
  } catch (error) {
    return handleApiError(error);
  }
}
