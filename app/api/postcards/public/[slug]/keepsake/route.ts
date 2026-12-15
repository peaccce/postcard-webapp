import { apiError, handleApiError } from "@/lib/api/response";
import { createPhotoReadUrl, findPublishedPostcard } from "@/lib/postcards/server";
import { wrapPostcardMessage } from "@/lib/postcards/presentation";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import type { HandwritingStroke, StampDesign } from "@/types/postcard";

type KeepsakeRouteContext = { params: Promise<{ slug: string }> };

function escapeXml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[character]!);
}

async function imageDataUrl(path: string | null) {
  if (!path) return null;
  const url = await createPhotoReadUrl(path);
  if (!url) return null;
  const response = await fetch(url);
  if (!response.ok) return null;
  const mimeType = response.headers.get("content-type") || "image/jpeg";
  return `data:${mimeType};base64,${Buffer.from(await response.arrayBuffer()).toString("base64")}`;
}

function renderHandwriting(strokes: HandwritingStroke[], layout: "landscape" | "portrait", portraitLineHeight: number) {
  // Match HandwritingContent's 1000 × 600 viewBox with
  // preserveAspectRatio="none" inside the browser postcard canvas.
  const landscape = layout === "landscape";
  const scaleX = landscape ? .6784 : 1.44;
  const scaleY = landscape ? 1.1056 : (720 - portraitLineHeight) / 600;
  const offsetX = landscape ? 860.8 : 80;
  const offsetY = landscape ? 356.8 : 1422 + portraitLineHeight;
  const paths = strokes.map((stroke) => {
    const points = stroke.points.map((point) => `${point.x},${point.y}`).join(" ");
    const pressure = stroke.points.reduce((sum, point) => sum + point.pressure, 0) / Math.max(1, stroke.points.length);
    return `<polyline points="${points}" fill="none" stroke="#6f665c" stroke-width="${Math.max(3.2, 5.2 + pressure * 4)}" stroke-linecap="round" stroke-linejoin="round"/>`;
  }).join("");
  return `<g transform="translate(${offsetX} ${offsetY}) scale(${scaleX} ${scaleY})">${paths}</g>`;
}

function stampPolygonPoints(x: number, y: number, size: number) {
  const points: Array<[number, number]> = [];
  const start = .07;
  const end = .93;
  const inset = .07;
  const outer = .02;
  const step = (end - start) / 9;
  points.push([start, inset]);
  for (let index = 0; index < 9; index += 1) {
    const offset = start + index * step;
    points.push([offset + step * .2, inset], [offset + step * .2, outer], [offset + step * .8, outer], [offset + step * .8, inset], [offset + step, inset]);
  }
  for (let index = 0; index < 9; index += 1) {
    const offset = start + index * step;
    points.push([end, offset + step * .2], [1 - outer, offset + step * .2], [1 - outer, offset + step * .8], [end, offset + step * .8], [end, offset + step]);
  }
  for (let index = 0; index < 9; index += 1) {
    const offset = end - index * step;
    points.push([offset - step * .2, end], [offset - step * .2, 1 - outer], [offset - step * .8, 1 - outer], [offset - step * .8, end], [offset - step, end]);
  }
  for (let index = 0; index < 9; index += 1) {
    const offset = end - index * step;
    points.push([start, offset - step * .2], [outer, offset - step * .2], [outer, offset - step * .8], [start, offset - step * .8], [start, offset - step]);
  }
  return points.map(([pointX, pointY]) => `${x + pointX * size},${y + pointY * size}`).join(" ");
}

function renderStamp(stamp: StampDesign, image: string | null, layout: "landscape" | "portrait") {
  const colors = { classic: "#b8493f", green: "#466858", indigo: "#44577d", brown: "#8a6047", photo: "#6f665c", date: "#9b6a45" };
  const postmarkColors = { red: "#b8493f", blue: "#4f6686", brown: "#8a6047" };
  const x = layout === "landscape" ? 1320 : 1245;
  const y = layout === "landscape" ? 95 : 1035;
  const photo = stamp.template === "photo" && image ? `<image href="${image}" x="${x}" y="${y}" width="220" height="220" preserveAspectRatio="xMidYMid slice" clip-path="url(#stampClip)"/>` : "";
  const postmarkX = layout === "landscape" ? 1245 : 1140;
  const postmarkY = layout === "landscape" ? 335 : 1150;
  const outline = stampPolygonPoints(x, y, 220);
  const postmark = stamp.postmark?.applied ? `<g transform="translate(${postmarkX} ${postmarkY}) rotate(-9)" opacity=".68" stroke="${postmarkColors[stamp.postmark.color]}" fill="none"><ellipse cx="0" cy="0" rx="100" ry="68" stroke-width="5"/><ellipse cx="0" cy="0" rx="91" ry="59" stroke-width="2"/><line x1="-66" y1="3" x2="66" y2="3" stroke-width="1.5" opacity=".7"/><circle cx="0" cy="-48" r="4" fill="${postmarkColors[stamp.postmark.color]}" stroke="none"/><circle cx="0" cy="48" r="4" fill="${postmarkColors[stamp.postmark.color]}" stroke="none"/><text x="0" y="-6" text-anchor="middle" fill="${postmarkColors[stamp.postmark.color]}" stroke="none" font-size="24" font-family="serif">${escapeXml(stamp.postmark.text)}</text><text x="0" y="26" text-anchor="middle" fill="${postmarkColors[stamp.postmark.color]}" stroke="none" font-size="17">${escapeXml(stamp.postmark.date)}</text><path d="M88 -28c24-8 48 8 72 0s48 8 72 0M92 0c24-8 48 8 72 0s48 8 72 0M88 28c24-8 48 8 72 0s48 8 72 0" stroke-width="3" stroke-linecap="round"/></g>` : "";
  const stampContent = `<g><polygon points="${outline}" fill="${colors[stamp.template]}"/>${photo}<rect x="${x + 14}" y="${y + 14}" width="192" height="192" fill="none" stroke="#fffaf0" stroke-width="3" opacity=".8"/><text x="${x + 110}" y="${y + 52}" text-anchor="middle" fill="#fffaf0" font-size="24" letter-spacing="3">${escapeXml(stamp.topText)}</text><text x="${x + 110}" y="${y + 137}" text-anchor="middle" fill="#fffaf0" font-size="68" font-family="serif" font-style="italic">${escapeXml(stamp.mainText)}</text><text x="${x + 110}" y="${y + 184}" text-anchor="middle" fill="#fffaf0" font-size="22" letter-spacing="3">${escapeXml(stamp.bottomText)}</text></g>`;
  return layout === "landscape"
    ? `<g transform="translate(331 20.4) scale(.785)">${stampContent}</g><g transform="translate(570 51) scale(.58)">${postmark}</g>`
    : `${stampContent}${postmark}`;
}

export async function GET(request: Request, context: KeepsakeRouteContext) {
  if (!isSupabaseConfigured()) return apiError("Supabase 尚未配置。", 503);
  try {
    const { slug } = await context.params;
    const result = await findPublishedPostcard(slug);
    if (!result || result.link.status === "revoked" || !result.postcard) return apiError("这张明信片不可收藏。", 404);
    const postcard = result.postcard;
    const [photo, stampPhoto] = await Promise.all([imageDataUrl(postcard.photo_path), imageDataUrl(postcard.stamp_design?.imagePath || null)]);
    const layout = postcard.layout_orientation || "landscape";
    const landscape = layout === "landscape";
    const requestedFrameColor = new URL(request.url).searchParams.get("frameColor") || "";
    const frameColor = /^#[0-9a-f]{6}$/i.test(requestedFrameColor) ? requestedFrameColor : "#c7d7d8";
    // The portrait browser canvas naturally fits 30 CJK glyphs at its rendered
    // width. Keep the exported SVG on the same line boundaries.
    const messageLines = wrapPostcardMessage(postcard.message, layout, 10, landscape ? 18 : 30);
    const landscapeLineHeight = Math.min(58, 490 / Math.max(messageLines.length, 1));
    const portraitLineHeight = Math.min(6.88, 44 / Math.max(wrapPostcardMessage(postcard.message, layout).length, 1)) * 16;
    const portraitFontSize = portraitLineHeight / 2.15;
    const portraitTextY = 1523 + (portraitLineHeight - portraitFontSize) / 2 + portraitFontSize * .86;
    const message = postcard.message_mode === "handwriting"
      ? renderHandwriting(postcard.handwriting || [], layout, portraitLineHeight)
      : messageLines.map((line, index) => `<text x="${landscape ? 845 : 96}" y="${landscape ? 413 + index * landscapeLineHeight : portraitTextY + index * portraitLineHeight}" fill="#6f665c" font-size="${landscape ? 27 : portraitFontSize}" font-family="serif">${escapeXml(line)}</text>`).join("");
    const photoBox = landscape ? { x: 40, y: 40, width: 760, height: 1000 } : { x: 65, y: 65, width: 1470, height: 875 };
    const frontContent = photo
      ? `<image href="${photo}" x="${photoBox.x}" y="${photoBox.y}" width="${photoBox.width}" height="${photoBox.height}" preserveAspectRatio="xMidYMid slice" clip-path="url(#photoClip)"/>`
      : `<rect x="${photoBox.x}" y="${photoBox.y}" width="${photoBox.width}" height="${photoBox.height}" fill="#f3f0e8"/><text x="${photoBox.x + photoBox.width / 2}" y="${photoBox.y + photoBox.height / 2}" text-anchor="middle" fill="#968c81" font-size="38">尚未选择照片</text>`;
    const stamp = postcard.stamp_design || { template: "classic", topText: "POSTCARD", mainText: "24", bottomText: "MOMENTS", postmark: { applied: false, text: "沿途邮局", date: "", color: "red" } };
    const rules = postcard.message_mode === "text"
      ? Array.from({ length: messageLines.length }, (_, index) => `<line x1="${landscape ? 830 : 96}" y1="${landscape ? 435 + index * landscapeLineHeight : 1523 + (index + 1) * portraitLineHeight}" x2="${landscape ? 1540 : 1504}" y2="${landscape ? 435 + index * landscapeLineHeight : 1523 + (index + 1) * portraitLineHeight}" stroke="#6f665c" stroke-width="1.5" opacity=".13"/>`).join("")
      : "";
    const stampClip = landscape ? { x: 1320, y: 95 } : { x: 1245, y: 1035 };
    const commonDefs = `<defs><clipPath id="photoClip"><rect x="${photoBox.x}" y="${photoBox.y}" width="${photoBox.width}" height="${photoBox.height}"/></clipPath><clipPath id="stampClip"><polygon points="${stampPolygonPoints(stampClip.x, stampClip.y, 220)}"/></clipPath><filter id="paperShadow" x="-10%" y="-10%" width="120%" height="120%"><feDropShadow dx="0" dy="8" stdDeviation="10" flood-color="#465759" flood-opacity=".18"/></filter></defs>`;
    const keepsakeDate = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "Asia/Shanghai" }).format(new Date()).replace(", ", ",");
    const svg = landscape
      ? `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1080" viewBox="0 0 1600 1080">${commonDefs}<rect width="1600" height="1080" fill="${frameColor}"/><rect x="20" y="20" width="1560" height="1040" fill="#fff" stroke="${frameColor}" stroke-width="2" filter="url(#paperShadow)"/>${frontContent}<text x="845" y="90" fill="#6f665c" font-size="24" font-family="serif" font-style="italic">From：${postcard.sender_name ? escapeXml(postcard.sender_name) : "一位远方的朋友"}</text><text x="845" y="245" fill="#312b25" font-size="30" font-family="serif">To：${postcard.recipient_name ? escapeXml(postcard.recipient_name) : "收到这张明信片的你"}</text>${renderStamp(stamp, stampPhoto, layout)}${rules}${message}<text x="1540" y="1010" text-anchor="end" fill="#6f665c" font-size="20" font-family="serif" font-style="italic">${keepsakeDate}</text></svg>`
      : `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="2260" viewBox="0 0 1600 2260">${commonDefs}<rect width="1600" height="2260" fill="${frameColor}"/><rect x="28" y="28" width="1544" height="2204" fill="#fff" stroke="${frameColor}" stroke-width="2" filter="url(#paperShadow)"/>${frontContent}<text x="90" y="1020" fill="#6f665c" font-size="28" font-family="serif" font-style="italic">From：${postcard.sender_name ? escapeXml(postcard.sender_name) : "一位远方的朋友"}</text><text x="90" y="1215" fill="#312b25" font-size="36" font-family="serif">To：${postcard.recipient_name ? escapeXml(postcard.recipient_name) : "收到这张明信片的你"}</text>${renderStamp(stamp, stampPhoto, layout)}${rules}${message}<text x="1500" y="2165" text-anchor="end" fill="#6f665c" font-size="24" font-family="serif" font-style="italic">${keepsakeDate}</text></svg>`;
    return new Response(svg, { headers: { "content-type": "image/svg+xml; charset=utf-8", "cache-control": "private, no-store" } });
  } catch (error) {
    return handleApiError(error);
  }
}
