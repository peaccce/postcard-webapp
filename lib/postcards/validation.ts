const ACCEPTED_PHOTO_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export function readEditToken(request: Request) {
  const token = request.headers.get("x-postcard-edit-token")?.trim();
  return token && token.length >= 32 ? token : null;
}

export function parsePostcardPatch(value: unknown) {
  if (!value || typeof value !== "object") return null;
  const body = value as Record<string, unknown>;
  const result: Record<string, unknown> = {};

  if ("stage" in body) {
    if (body.stage !== "front" && body.stage !== "back" && body.stage !== "preview") return null;
    result.editor_stage = body.stage;
  }

  if ("layout" in body) {
    if (body.layout !== "landscape" && body.layout !== "portrait") return null;
    result.layout_orientation = body.layout;
  }

  if ("messageMode" in body) {
    if (body.messageMode !== "text" && body.messageMode !== "handwriting") return null;
    result.message_mode = body.messageMode;
  }

  if ("handwriting" in body) {
    if (!Array.isArray(body.handwriting) || body.handwriting.length > 200) return null;
    let pointCount = 0;
    const valid = body.handwriting.every((stroke) => {
      if (!stroke || typeof stroke !== "object") return false;
      const points = (stroke as Record<string, unknown>).points;
      if (!Array.isArray(points) || points.length < 1 || points.length > 1000) return false;
      pointCount += points.length;
      return points.every((point) => {
        if (!point || typeof point !== "object") return false;
        const { x, y, pressure } = point as Record<string, unknown>;
        return typeof x === "number" && Number.isFinite(x) && x >= 0 && x <= 1000
          && typeof y === "number" && Number.isFinite(y) && y >= 0 && y <= 600
          && typeof pressure === "number" && Number.isFinite(pressure) && pressure >= 0 && pressure <= 1;
      });
    });
    if (!valid || pointCount > 20_000 || JSON.stringify(body.handwriting).length > 500_000) return null;
    result.handwriting = body.handwriting;
  }

  if ("stamp" in body) {
    if (!body.stamp || typeof body.stamp !== "object") return null;
    const stamp = body.stamp as Record<string, unknown>;
    const templates = new Set(["classic", "green", "indigo", "brown", "photo", "date"]);
    if (!templates.has(String(stamp.template))) return null;
    if (typeof stamp.topText !== "string" || Array.from(stamp.topText).length > 12) return null;
    if (typeof stamp.mainText !== "string" || Array.from(stamp.mainText).length > 10) return null;
    if (typeof stamp.bottomText !== "string" || Array.from(stamp.bottomText).length > 12) return null;
    if (stamp.imagePath !== undefined && (typeof stamp.imagePath !== "string" || stamp.imagePath.length > 500)) return null;
    if (!stamp.postmark || typeof stamp.postmark !== "object") return null;
    const postmark = stamp.postmark as Record<string, unknown>;
    if (typeof postmark.applied !== "boolean") return null;
    if (typeof postmark.text !== "string" || Array.from(postmark.text).length > 8) return null;
    if (typeof postmark.date !== "string" || Array.from(postmark.date).length > 12) return null;
    if (postmark.color !== "red" && postmark.color !== "blue" && postmark.color !== "brown") return null;
    result.stamp_design = {
      template: stamp.template,
      topText: stamp.topText,
      mainText: stamp.mainText,
      bottomText: stamp.bottomText,
      postmark: { applied: postmark.applied, text: postmark.text, date: postmark.date, color: postmark.color },
      ...(stamp.imagePath ? { imagePath: stamp.imagePath } : {}),
    };
  }

  const stringFields = [
    ["frontCaption", "front_caption", 30],
    ["message", "message", 160],
    ["senderName", "sender_name", 20],
    ["recipientName", "recipient_name", 40],
    ["photoName", "photo_name", 255],
    ["photoType", "photo_type", 100],
    ["photoPath", "photo_path", 500],
  ] as const;

  for (const [inputKey, databaseKey, maxLength] of stringFields) {
    if (!(inputKey in body)) continue;
    const fieldValue = body[inputKey];
    if (fieldValue === null && inputKey === "photoPath") {
      result[databaseKey] = null;
      continue;
    }
    if (typeof fieldValue !== "string" || Array.from(fieldValue).length > maxLength) return null;
    result[databaseKey] = fieldValue;
  }

  return Object.keys(result).length > 0 ? result : null;
}

export function validatePhotoMetadata(value: unknown) {
  if (!value || typeof value !== "object") return null;
  const body = value as Record<string, unknown>;
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const type = typeof body.type === "string" ? body.type.toLowerCase() : "";
  const size = typeof body.size === "number" ? body.size : NaN;

  if (!name || name.length > 255 || !ACCEPTED_PHOTO_TYPES.has(type) || !Number.isFinite(size) || size <= 0 || size > 15 * 1024 * 1024) {
    return null;
  }

  return { name, type, size };
}
