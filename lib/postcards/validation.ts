const ACCEPTED_PHOTO_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export function readEditToken(request: Request) {
  const token = request.headers.get("x-postcard-edit-token")?.trim();
  return token && token.length >= 32 ? token : null;
}

export function parsePostcardPatch(value: unknown) {
  if (!value || typeof value !== "object") return null;
  const body = value as Record<string, unknown>;
  const result: Record<string, string | null> = {};

  if ("stage" in body) {
    if (body.stage !== "front" && body.stage !== "back" && body.stage !== "preview") return null;
    result.editor_stage = body.stage;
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
