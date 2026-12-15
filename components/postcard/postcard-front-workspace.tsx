"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, PointerEvent as ReactPointerEvent } from "react";
import { createSupabaseBrowser } from "@/lib/supabase/browser";
import {
  ACTIVE_DRAFT_STORAGE_KEY,
  historyEntryFromPostcard,
  upsertPostcardHistory,
} from "@/lib/postcards/local-history";
import { wrapPostcardMessage } from "@/lib/postcards/presentation";
import type { HandwritingPoint, HandwritingStroke, MessageMode, PersistedPostcard, PostcardDraft, PostcardLayout, PostcardPhoto, PostcardStage, StampDesign, StampTemplate } from "@/types/postcard";

type HandwritingTool = "pen" | "eraser";

const MAX_PHOTO_SIZE = 15 * 1024 * 1024;
const ACCEPTED_PHOTO_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const ACCEPTED_PHOTO_EXTENSIONS = new Set(["jpg", "jpeg", "png", "webp"]);
const PHOTO_INPUT_ID = "postcard-photo";
const STAMP_INPUT_ID = "postcard-stamp-photo";
const DEFAULT_STAMP: StampDesign = { template: "classic", topText: "POSTCARD", mainText: "24", bottomText: "MOMENTS", postmark: { applied: false, text: "沿途邮局", date: "", color: "red" } };

function stampPerforationPoints() {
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
  return points;
}

const STAMP_CLIP_PATH = `polygon(${stampPerforationPoints().map(([x, y]) => `${x * 100}% ${y * 100}%`).join(",")})`;

interface DraftAccess {
  id: string;
  editToken: string;
}

async function readApiError(response: Response, fallback: string) {
  try {
    const payload = (await response.json()) as { error?: unknown };
    return typeof payload.error === "string" && payload.error ? payload.error : fallback;
  } catch {
    return fallback;
  }
}

const stages: Array<{
  id: PostcardStage;
  number: string;
  label: string;
  description: string;
}> = [
  { id: "back", number: "01", label: "编辑", description: "直接编辑完整明信片" },
  { id: "preview", number: "02", label: "预览", description: "检查并生成分享链接" },
];

function PhotoIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6" fill="none">
      <rect x="3" y="4" width="18" height="16" rx="2.5" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="8.5" cy="9" r="1.5" stroke="currentColor" strokeWidth="1.5" />
      <path d="m5.5 17 4.3-4.3a1.7 1.7 0 0 1 2.4 0l1.3 1.3 1.3-1.3a1.7 1.7 0 0 1 2.4 0l2.3 2.3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function CopyIcon({ copied = false }: { copied?: boolean }) {
  return copied ? (
    <svg aria-hidden="true" viewBox="0 0 20 20" className="size-5" fill="none">
      <path d="m4.5 10.5 3.2 3.2 7.8-8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ) : (
    <svg aria-hidden="true" viewBox="0 0 20 20" className="size-5" fill="none">
      <rect x="6.5" y="3.5" width="10" height="10" rx="1.8" stroke="currentColor" strokeWidth="1.5" />
      <path d="M13.5 13.5v1A2.5 2.5 0 0 1 11 17H5.5A2.5 2.5 0 0 1 3 14.5V9a2.5 2.5 0 0 1 2.5-2.5h1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function DownloadIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className="size-5" fill="none">
      <path d="M10 2.8v9.4m0 0 3.5-3.5M10 12.2 6.5 8.7M3.5 14.5v1A1.5 1.5 0 0 0 5 17h10a1.5 1.5 0 0 0 1.5-1.5v-1" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function isSupportedPhoto(file: File) {
  if (ACCEPTED_PHOTO_TYPES.has(file.type.toLowerCase())) return true;
  const extension = file.name.split(".").pop()?.toLowerCase();
  return file.type === "" && extension !== undefined && ACCEPTED_PHOTO_EXTENSIONS.has(extension);
}

function formatFileSize(size: number) {
  return `${(size / 1024 / 1024).toFixed(1)} MB`;
}

async function dominantPhotoColor(source: string) {
  const image = new window.Image();
  image.crossOrigin = "anonymous";
  image.src = source;
  await image.decode();

  const canvas = document.createElement("canvas");
  canvas.width = 48;
  canvas.height = 48;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("无法读取照片颜色。");
  context.drawImage(image, 0, 0, canvas.width, canvas.height);

  const buckets = new Map<string, { count: number; red: number; green: number; blue: number }>();
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
  for (let index = 0; index < pixels.length; index += 4) {
    if (pixels[index + 3] < 180) continue;
    const red = pixels[index];
    const green = pixels[index + 1];
    const blue = pixels[index + 2];
    const key = `${Math.floor(red / 24)}-${Math.floor(green / 24)}-${Math.floor(blue / 24)}`;
    const bucket = buckets.get(key) || { count: 0, red: 0, green: 0, blue: 0 };
    bucket.count += 1;
    bucket.red += red;
    bucket.green += green;
    bucket.blue += blue;
    buckets.set(key, bucket);
  }

  const dominant = [...buckets.values()].sort((left, right) => right.count - left.count)[0];
  if (!dominant) throw new Error("无法读取照片颜色。");
  const channel = (total: number) => Math.round(total / dominant.count).toString(16).padStart(2, "0");
  return `#${channel(dominant.red)}${channel(dominant.green)}${channel(dominant.blue)}`;
}

function strokePath(points: HandwritingPoint[]) {
  if (points.length === 1) return `M ${points[0].x} ${points[0].y} l 0.1 0`;
  return points.map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`).join(" ");
}

function HandwritingContent({
  strokes,
  editable = false,
  onChange,
  tool = "pen",
}: {
  strokes: HandwritingStroke[];
  editable?: boolean;
  onChange?: (strokes: HandwritingStroke[]) => void;
  tool?: HandwritingTool;
}) {
  const [activeStroke, setActiveStroke] = useState<HandwritingStroke | null>(null);
  const activeStrokeRef = useRef<HandwritingStroke | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  function updateActiveStroke(stroke: HandwritingStroke | null) {
    activeStrokeRef.current = stroke;
    setActiveStroke(stroke);
  }

  function pointFromEvent(event: ReactPointerEvent<SVGSVGElement>): HandwritingPoint | null {
    const svg = svgRef.current;
    if (!svg) return null;
    const bounds = svg.getBoundingClientRect();
    return {
      x: Math.round(Math.min(1000, Math.max(0, ((event.clientX - bounds.left) / bounds.width) * 1000)) * 10) / 10,
      y: Math.round(Math.min(600, Math.max(0, ((event.clientY - bounds.top) / bounds.height) * 600)) * 10) / 10,
      pressure: Math.round((event.pressure || (event.pointerType === "mouse" ? 0.5 : 0.35)) * 100) / 100,
    };
  }

  function handlePointerDown(event: ReactPointerEvent<SVGSVGElement>) {
    if (!editable || !event.isPrimary || (event.pointerType === "mouse" && event.button !== 0)) return;
    event.preventDefault();
    const point = pointFromEvent(event);
    if (!point) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    if (tool === "eraser") {
      eraseAtPoint(point);
      return;
    }
    updateActiveStroke({ points: [point] });
  }

  function handlePointerMove(event: ReactPointerEvent<SVGSVGElement>) {
    if (!editable || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    event.preventDefault();
    const point = pointFromEvent(event);
    if (!point) return;
    if (tool === "eraser") {
      eraseAtPoint(point);
      return;
    }
    const current = activeStrokeRef.current;
    if (!current) return;
    const last = current.points[current.points.length - 1];
    if (Math.hypot(point.x - last.x, point.y - last.y) < 2.5) return;
    updateActiveStroke({ points: [...current.points, point] });
  }

  function finishStroke(event: ReactPointerEvent<SVGSVGElement>) {
    if (tool === "eraser") {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
      return;
    }
    const completedStroke = activeStrokeRef.current;
    if (!completedStroke) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    onChange?.([...strokes, completedStroke]);
    updateActiveStroke(null);
  }

  function eraseAtPoint(point: HandwritingPoint) {
    const radius = 34;
    const remaining = strokes.filter((stroke) => !stroke.points.some((strokePoint) => Math.hypot(point.x - strokePoint.x, point.y - strokePoint.y) <= radius));
    if (remaining.length !== strokes.length) onChange?.(remaining);
  }

  const visibleStrokes = activeStroke ? [...strokes, activeStroke] : strokes;

  return (
    <div className={`relative h-full min-h-0 w-full overflow-hidden ${editable ? "handwriting-input-area" : ""}`}>
      <svg
        ref={svgRef}
        viewBox="0 0 1000 600"
        preserveAspectRatio="none"
        role={editable ? "application" : "img"}
        aria-label={editable ? "手写正文区域" : "手写正文"}
        className={`absolute inset-0 h-full w-full select-none ${editable ? `${tool === "eraser" ? "cursor-cell" : "cursor-crosshair"} rounded-sm focus-visible:outline-2 focus-visible:outline-post-red/35` : "pointer-events-none"}`}
        style={{ touchAction: editable ? "none" : undefined, WebkitUserSelect: "none", WebkitTouchCallout: "none" }}
        tabIndex={editable ? 0 : undefined}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishStroke}
        onPointerCancel={finishStroke}
      >
        {visibleStrokes.map((stroke, index) => {
          const averagePressure = stroke.points.reduce((sum, point) => sum + point.pressure, 0) / stroke.points.length;
          return <path key={index} d={strokePath(stroke.points)} fill="none" stroke="currentColor" strokeWidth={Math.max(3.2, 5.2 + averagePressure * 4)} strokeLinecap="round" strokeLinejoin="round" className="text-ink-muted" />;
        })}
      </svg>
      {editable && strokes.length === 0 && !activeStroke ? <p className="pointer-events-none absolute inset-0 grid place-items-center font-serif text-[2.4cqw] italic text-ink-soft">用 Pencil 或手指在这里书写</p> : null}
    </div>
  );
}

const stampColors: Record<Exclude<StampTemplate, "photo" | "date">, string> = {
  classic: "#b8493f",
  green: "#466858",
  indigo: "#44577d",
  brown: "#8a6047",
};

function Stamp({ design, onEdit, compact = false }: { design: StampDesign; onEdit?: () => void; compact?: boolean }) {
  const isPhoto = design.template === "photo" && design.imageUrl;
  const backgroundColor = design.template === "date" ? "#9b6a45" : design.template === "photo" ? "#6f665c" : stampColors[design.template];
  const content = (
    <div className="stamp relative grid shrink-0 place-items-center overflow-hidden" style={{ backgroundColor, clipPath: STAMP_CLIP_PATH, ...(compact ? { width: "13cqw", height: "13cqw" } : {}) }}>
      {isPhoto ? <Image src={design.imageUrl!} alt="自定义邮票图片" fill unoptimized sizes="120px" className="object-cover" /> : null}
      <div className={`relative z-10 grid h-[84%] w-[84%] place-items-center border border-white/70 text-center text-paper ${isPhoto ? "bg-black/20 [text-shadow:0_1px_4px_rgba(0,0,0,.65)]" : ""}`}>
        <span className="stamp-label max-w-full truncate tracking-[0.12em]" style={compact ? { fontSize: "1.35cqw" } : undefined}>{design.topText}</span>
        <span className="stamp-number max-w-full truncate font-serif italic" style={compact ? { marginBlock: "-1.08cqw", fontSize: "4.06cqw" } : undefined}>{design.template === "date" ? (design.mainText || new Date().getFullYear()) : design.mainText}</span>
        <span className="stamp-meta max-w-full truncate tracking-[0.16em]" style={compact ? { fontSize: "1.22cqw" } : undefined}>{design.bottomText}</span>
      </div>
      {onEdit ? <span className="stamp-edit-hint absolute inset-x-0 bottom-[7%] z-20 text-center text-[1.25cqw] font-semibold text-white">点击 DIY</span> : null}
    </div>
  );

  return onEdit ? <button type="button" onClick={onEdit} className="stamp-edit-button shrink-0" aria-label="自定义邮票">{content}</button> : content;
}

function Postmark({ design, compact = false }: { design: StampDesign["postmark"]; compact?: boolean }) {
  if (!design.applied) return null;
  const colors = { red: "#b8493f", blue: "#4f6686", brown: "#8a6047" };
  return (
    <svg className="postcard-postmark" viewBox="0 0 250 140" role="img" aria-label={`邮戳：${design.text} ${design.date}`} style={{ color: colors[design.color], ...(compact ? { top: "8.1cqw", right: "9.5cqw", width: "14cqw", height: "7.84cqw" } : {}) }}>
      <defs>
        <filter id="postmark-ink" x="-12%" y="-16%" width="124%" height="132%">
          <feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="2" seed="8" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="0.8" />
        </filter>
      </defs>
      <g filter="url(#postmark-ink)">
      <g fill="none" stroke="currentColor">
        <ellipse cx="72" cy="70" rx="62" ry="58" strokeWidth="5" />
        <ellipse cx="72" cy="70" rx="54" ry="50" strokeWidth="2" />
        <path d="M126 43c20-8 40 8 60 0s40 8 58 0M130 65c20-8 40 8 60 0s40 8 58 0M126 87c20-8 40 8 60 0s40 8 58 0" strokeWidth="4" strokeLinecap="round" />
      </g>
      <text x="72" y="62" textAnchor="middle" fill="currentColor" className="postcard-postmark-name">{design.text}</text>
      <path d="M31 72h82" stroke="currentColor" strokeWidth="1.5" opacity=".7" />
      <text x="72" y="94" textAnchor="middle" fill="currentColor" className="postcard-postmark-date">{design.date}</text>
      <circle cx="72" cy="29" r="2.5" fill="currentColor" /><circle cx="72" cy="111" r="2.5" fill="currentColor" />
      </g>
    </svg>
  );
}

function CombinedPostcardCanvas({
  draft,
  photoInputId,
  onPhotoError,
  onMessageChange,
  onHandwritingChange,
  handwritingTool,
  onEditStamp,
  onSenderNameChange,
  onRecipientNameChange,
  expandToContainer = false,
}: {
  draft: Readonly<PostcardDraft>;
  photoInputId?: string;
  onPhotoError: () => void;
  onMessageChange?: (message: string) => void;
  onHandwritingChange?: (strokes: HandwritingStroke[]) => void;
  handwritingTool?: HandwritingTool;
  onEditStamp?: () => void;
  onSenderNameChange?: (senderName: string) => void;
  onRecipientNameChange?: (recipientName: string) => void;
  expandToContainer?: boolean;
}) {
  const portrait = draft.layout === "portrait";
  const messageLines = wrapPostcardMessage(draft.message || "在这里写下想说的话。", draft.layout);
  const displayedMessageLines = wrapPostcardMessage(
    draft.message || "在这里写下想说的话。",
    draft.layout,
    10,
    portrait ? 30 : 18,
  );
  const messageLineHeight = Math.min(
    portrait ? 6.88 : 4.73,
    (portrait ? 44 : 40) / Math.max(messageLines.length, 1),
  );
  const messageTextStyle = {
    fontSize: `${messageLineHeight / 2.15}cqw`,
    lineHeight: `${messageLineHeight}cqw`,
  };
  const photoVisual = draft.photo ? (
    <Image src={draft.photo.objectUrl} alt="明信片照片" fill unoptimized sizes={portrait ? "480px" : "336px"} className="object-cover" onError={onPhotoError} />
  ) : (
    <div className="absolute inset-[7%] flex flex-col items-center justify-center gap-2 border border-dashed border-ink/15 text-ink-soft"><PhotoIcon /><span className="text-[2.1cqw] font-semibold">尚未选择照片</span></div>
  );
  const photoContent = photoInputId ? (
    <label htmlFor={photoInputId} className="group absolute inset-0 cursor-pointer" aria-label={draft.photo ? "更换明信片照片" : "选择明信片照片"}>
      {photoVisual}
      <span className="absolute inset-0 grid place-items-center bg-ink/0 text-[2cqw] font-semibold text-white opacity-0 transition-all group-hover:bg-ink/20 group-hover:opacity-100 group-focus-within:bg-ink/20 group-focus-within:opacity-100">{draft.photo ? "点击更换照片" : "点击选择照片"}</span>
    </label>
  ) : photoVisual;

  return (
    <div className={`postcard postcard-object combined-postcard ${portrait ? "postcard-portrait" : "postcard-landscape"} relative mx-auto flex w-full overflow-hidden ${portrait ? `aspect-[0.72/1] flex-col ${expandToContainer ? "max-w-none" : "max-w-md"}` : `aspect-[1.48/1] flex-row ${expandToContainer ? "max-w-none" : "max-w-2xl"}`}`} style={{ borderRadius: 0 }}>
      <div className={`postcard-photo-surface relative shrink-0 overflow-hidden bg-[#f3f0e8] ${portrait ? "h-[46%] w-full" : "h-full w-1/2"}`}>{photoContent}</div>
      <div className={`postcard-writing-surface relative flex min-h-0 min-w-0 flex-1 flex-col ${portrait ? "p-[5cqw]" : "p-[3.8cqw]"}`}>
        <div className="relative z-10 flex min-h-[16.5cqw] items-start justify-between gap-[2cqw]">
          <div className="min-w-0 pt-[.5cqw] font-serif text-ink-muted">
            {onSenderNameChange ? (
              <label className={`flex min-w-0 items-baseline italic ${portrait ? "text-[2.7cqw]" : "text-[1.8cqw]"}`}>From：<input aria-label="署名" value={draft.senderName} onChange={(event) => onSenderNameChange(event.target.value)} maxLength={20} className="min-w-0 flex-1 border-0 bg-transparent font-serif italic text-inherit outline-none placeholder:text-ink-soft" placeholder="你的名字" /></label>
            ) : <p className={`truncate italic ${portrait ? "text-[2.7cqw]" : "text-[1.8cqw]"}`}>From：{draft.senderName || "一位远方的朋友"}</p>}
            {onRecipientNameChange ? (
              <label className={`mt-[2.1cqw] flex min-w-0 items-baseline text-ink ${portrait ? "text-[3.1cqw]" : "text-[2.15cqw]"}`}>To：<input aria-label="收件人称呼" value={draft.recipientName} onChange={(event) => onRecipientNameChange(event.target.value)} maxLength={40} className="min-w-0 flex-1 border-0 bg-transparent font-serif text-inherit outline-none placeholder:text-ink-soft" placeholder="收件人称呼" /></label>
            ) : <p className={`mt-[2.1cqw] truncate text-ink ${portrait ? "text-[3.1cqw]" : "text-[2.15cqw]"}`}>To：{draft.recipientName || "收到明信片的你"}</p>}
          </div>
          <div className="relative flex shrink-0 items-start">
            <Postmark design={draft.stamp.postmark} compact={!portrait} />
            <Stamp design={draft.stamp} onEdit={onEditStamp} compact={!portrait} />
          </div>
        </div>
        <div
          className={`relative min-h-0 flex-1 overflow-hidden ${portrait ? "portrait-message-area" : ""} ${draft.messageMode === "text" ? "typed-message-paper" : ""} ${draft.messageMode === "handwriting" && onHandwritingChange ? "handwriting-input-area" : ""}`}
          style={{
            marginTop: portrait ? `${3.5 + messageLineHeight}cqw` : "2cqw",
            ...(draft.messageMode === "text" ? {
              backgroundImage: onMessageChange ? undefined : "none",
              backgroundSize: `100% ${messageLineHeight}cqw`,
            } : {}),
          }}
        >
          {draft.messageMode === "handwriting" ? (
            <HandwritingContent strokes={draft.handwriting} editable={Boolean(onHandwritingChange)} onChange={onHandwritingChange} tool={handwritingTool} />
          ) : onMessageChange ? (
            <textarea aria-label="明信片正文" value={draft.message} onChange={(event) => onMessageChange(event.target.value)} maxLength={160} className="relative z-10 h-full w-full resize-none overflow-hidden bg-transparent px-[1cqw] py-[.6cqw] font-serif text-ink-muted outline-none placeholder:italic placeholder:text-ink-soft" style={messageTextStyle} placeholder="在这里写下想说的话。" />
          ) : (
            <p
              className="relative z-10 px-[1cqw] font-serif text-ink-muted"
              style={{
                ...messageTextStyle,
                backgroundImage: `repeating-linear-gradient(to bottom, transparent 0, transparent calc(${messageLineHeight}cqw - 1px), rgba(49, 43, 37, .13) calc(${messageLineHeight}cqw - 1px), rgba(49, 43, 37, .13) ${messageLineHeight}cqw)`,
              }}
            >
              {displayedMessageLines.map((line, index) => <span key={`${index}-${line}`} className="block whitespace-pre">{line || "\u00a0"}</span>)}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function DeliveryPostcardPreview({
  draft,
  onPhotoError,
}: {
  draft: Readonly<PostcardDraft>;
  onPhotoError: () => void;
}) {
  const [deliveryPhase, setDeliveryPhase] = useState<"hidden" | "dropping" | "delivered">("hidden");

  useEffect(() => {
    let secondFrame = 0;
    const firstFrame = window.requestAnimationFrame(() => {
      secondFrame = window.requestAnimationFrame(() => setDeliveryPhase("dropping"));
    });
    const timer = window.setTimeout(() => setDeliveryPhase("delivered"), 4_550);
    return () => {
      window.cancelAnimationFrame(firstFrame);
      window.cancelAnimationFrame(secondFrame);
      window.clearTimeout(timer);
    };
  }, []);

  const delivered = deliveryPhase === "delivered";

  return (
    <div className={`mailbox-delivery-scene ${delivered ? "is-delivered" : ""}`} aria-label={delivered ? "已经抵达的明信片" : "明信片正在从信箱中抵达"}>
      <div className="mailbox-delivery-box" aria-hidden="true">
        <div className="mailbox-delivery-slot" />
        <span>POSTCARD DELIVERY</span>
      </div>
      <div className={`mailbox-delivery-card is-${draft.layout} is-${deliveryPhase}`}>
        <CombinedPostcardCanvas draft={draft} onPhotoError={onPhotoError} expandToContainer />
      </div>
    </div>
  );
}

export function PostcardFrontWorkspace({ initialDraft }: { initialDraft: Readonly<PostcardDraft> }) {
  const [draft, setDraft] = useState<PostcardDraft>({ ...initialDraft, stage: initialDraft.stage === "preview" ? "preview" : "back" });
  const [continueNotice, setContinueNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [persistenceReady, setPersistenceReady] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"local" | "saving" | "saved" | "error">("local");
  const [persistenceError, setPersistenceError] = useState<string | null>(null);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [revokedUrl, setRevokedUrl] = useState<string | null>(null);
  const [openedAt, setOpenedAt] = useState<string | null>(null);
  const [isPublishing, setIsPublishing] = useState(false);
  const [isPhotoUploading, setIsPhotoUploading] = useState(false);
  const [isStampEditorOpen, setIsStampEditorOpen] = useState(false);
  const [isStampPreviewFocused, setIsStampPreviewFocused] = useState(false);
  const [isStampUploading, setIsStampUploading] = useState(false);
  const [isLinkCopied, setIsLinkCopied] = useState(false);
  const [handwritingTool, setHandwritingTool] = useState<HandwritingTool>("pen");
  const objectUrlRef = useRef<string | null>(null);
  const draftAccessRef = useRef<DraftAccess | null>(null);
  const persistencePromiseRef = useRef<Promise<DraftAccess | null> | null>(null);
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    let cancelled = false;

    async function initializePersistence(): Promise<DraftAccess | null> {
      try {
        const stored = window.localStorage.getItem(ACTIVE_DRAFT_STORAGE_KEY);
        const parsed = stored ? (JSON.parse(stored) as Partial<DraftAccess>) : null;
        let access = parsed && typeof parsed.id === "string" && typeof parsed.editToken === "string"
          ? { id: parsed.id, editToken: parsed.editToken }
          : null;

        if (access) {
          const response = await fetch(`/api/postcards/${access.id}`, {
            headers: { "x-postcard-edit-token": access.editToken },
          });
          if (response.ok) {
            const payload = (await response.json()) as { postcard: PersistedPostcard };
            if (!cancelled) {
              const persisted = payload.postcard;
              upsertPostcardHistory(historyEntryFromPostcard(persisted, access.editToken));
              setDraft({
                stage: persisted.stage === "preview" ? "preview" : "back",
                layout: persisted.layout || "landscape",
                photo: persisted.photo?.objectUrl ? persisted.photo : null,
                frontCaption: "",
                message: persisted.message,
                messageMode: persisted.messageMode || "text",
                handwriting: Array.isArray(persisted.handwriting) ? persisted.handwriting : [],
                stamp: persisted.stamp || DEFAULT_STAMP,
                senderName: persisted.senderName,
                recipientName: persisted.recipientName,
              });
              if (persisted.status === "published" && persisted.linkStatus === "active") {
                setShareUrl(`${window.location.origin}/p/${persisted.publicSlug}`);
                setOpenedAt(persisted.openedAt);
                setContinueNotice(true);
              } else if (persisted.linkStatus === "revoked") {
                setRevokedUrl(`${window.location.origin}/p/${persisted.publicSlug}`);
                setContinueNotice(true);
              }
            }
          } else if (response.status === 404 || response.status === 401) {
            window.localStorage.removeItem(ACTIVE_DRAFT_STORAGE_KEY);
            access = null;
          } else {
            throw new Error(await readApiError(response, "无法恢复云端草稿。"));
          }
        }

        if (!access) {
          const response = await fetch("/api/postcards", { method: "POST" });
          if (!response.ok) throw new Error(await readApiError(response, "无法创建云端草稿。"));
          const payload = (await response.json()) as { postcard: { id: string; publicSlug: string; status: "draft"; createdAt: string; updatedAt: string }; editToken: string };
          access = { id: payload.postcard.id, editToken: payload.editToken };
          window.localStorage.setItem(ACTIVE_DRAFT_STORAGE_KEY, JSON.stringify(access));
          upsertPostcardHistory({ ...access, publicSlug: null, revokedSlugs: [], status: "draft", recipientName: "", frontCaption: "", createdAt: payload.postcard.createdAt, updatedAt: payload.postcard.updatedAt });
        }

        if (!cancelled) {
          draftAccessRef.current = access;
          setPersistenceReady(true);
          setSaveStatus("saved");
        }
        return access;
      } catch (persistenceFailure) {
        if (!cancelled) {
          setPersistenceError(persistenceFailure instanceof Error ? persistenceFailure.message : "云端草稿暂时不可用，当前内容仍可在本页继续编辑。");
          setSaveStatus("error");
        }
        return null;
      }
    }

    persistencePromiseRef.current = initializePersistence();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    };
  }, []);

  useEffect(() => {
    if (!persistenceReady || !draftAccessRef.current || shareUrl || revokedUrl) return;
    const timeout = window.setTimeout(() => {
      const access = draftAccessRef.current;
      if (!access) return;
      setSaveStatus("saving");
      saveQueueRef.current = saveQueueRef.current
        .then(async () => {
          const response = await fetch(`/api/postcards/${access.id}`, {
            method: "PATCH",
            headers: {
              "content-type": "application/json",
              "x-postcard-edit-token": access.editToken,
            },
            body: JSON.stringify({
              stage: draft.stage,
              layout: draft.layout,
              frontCaption: "",
              message: draft.message,
              messageMode: draft.messageMode,
              handwriting: draft.handwriting,
              stamp: draft.stamp,
              senderName: draft.senderName,
              recipientName: draft.recipientName,
            }),
          });
          if (!response.ok) throw new Error(await readApiError(response, "草稿保存失败。"));
          setSaveStatus("saved");
          setPersistenceError(null);
        })
        .catch((saveFailure) => {
          setSaveStatus("error");
          setPersistenceError(saveFailure instanceof Error ? saveFailure.message : "草稿未能保存，请检查网络后继续尝试。");
        });
    }, 700);

    return () => window.clearTimeout(timeout);
  }, [draft.handwriting, draft.layout, draft.message, draft.messageMode, draft.recipientName, draft.senderName, draft.stage, draft.stamp, persistenceReady, revokedUrl, shareUrl]);

  useEffect(() => {
    if (!shareUrl || !draftAccessRef.current || openedAt) return;
    const access = draftAccessRef.current;
    const interval = window.setInterval(async () => {
      try {
        const response = await fetch(`/api/postcards/${access.id}`, {
          headers: { "x-postcard-edit-token": access.editToken },
        });
        if (!response.ok) return;
        const payload = (await response.json()) as { postcard: PersistedPostcard };
        if (payload.postcard.openedAt) setOpenedAt(payload.postcard.openedAt);
      } catch {
        // Status polling is best-effort and should not interrupt the editor.
      }
    }, 30_000);
    return () => window.clearInterval(interval);
  }, [openedAt, shareUrl]);

  function updateDraft<K extends keyof PostcardDraft>(field: K, value: PostcardDraft[K]) {
    setDraft((current) => ({ ...current, [field]: value }));
  }

  function goToStage(stage: PostcardStage) {
    if (stage === "preview") {
      setContinueNotice(false);
    }
    updateDraft("stage", stage);
  }

  function releaseCurrentPhoto() {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  }

  async function persistPhoto(file: File) {
    const access = draftAccessRef.current || (await persistencePromiseRef.current);
    if (!access) {
      setPersistenceError("云端草稿尚未准备好，请稍后重新选择照片。");
      return;
    }

    try {
      setIsPhotoUploading(true);
      setSaveStatus("saving");
      const signingResponse = await fetch(`/api/postcards/${access.id}/photo-upload`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-postcard-edit-token": access.editToken,
        },
        body: JSON.stringify({ name: file.name, type: file.type, size: file.size }),
      });
      if (!signingResponse.ok) throw new Error("无法准备图片上传。");
      const signed = (await signingResponse.json()) as { path: string; token: string };
      const supabase = createSupabaseBrowser();
      const { error: uploadError } = await supabase.storage
        .from("postcard-photos")
        .uploadToSignedUrl(signed.path, signed.token, file, { contentType: file.type });
      if (uploadError) throw uploadError;

      const saveResponse = await fetch(`/api/postcards/${access.id}`, {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          "x-postcard-edit-token": access.editToken,
        },
        body: JSON.stringify({ photoPath: signed.path, photoName: file.name, photoType: file.type }),
      });
      if (!saveResponse.ok) throw new Error("无法保存图片信息。");
      updateDraft("photo", {
        name: file.name,
        objectUrl: objectUrlRef.current || "",
        type: file.type,
        storagePath: signed.path,
      });
      setSaveStatus("saved");
      setPersistenceError(null);
    } catch (uploadFailure) {
      setSaveStatus("error");
      setPersistenceError(uploadFailure instanceof Error ? uploadFailure.message : "照片未能上传，当前页面仍会保留本地预览。");
    } finally {
      setIsPhotoUploading(false);
    }
  }

  function handlePhotoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;

    if (!isSupportedPhoto(file)) {
      setError("暂不支持这种图片格式，请选择 JPG、PNG 或 WebP 图片。");
      return;
    }

    if (file.size > MAX_PHOTO_SIZE) {
      setError(`图片大小为 ${formatFileSize(file.size)}，请重新选择不超过 15 MB 的图片。`);
      return;
    }

    releaseCurrentPhoto();
    const objectUrl = URL.createObjectURL(file);
    const photo: PostcardPhoto = { name: file.name, objectUrl, type: file.type || "image/unknown" };
    objectUrlRef.current = objectUrl;
    updateDraft("photo", photo);
    setError(null);
    void persistPhoto(file);
  }

  async function handleStampPhotoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    if (!isSupportedPhoto(file) || file.size > 5 * 1024 * 1024) {
      setPersistenceError("邮票图片需为 JPG、PNG 或 WebP，且不超过 5 MB。");
      return;
    }
    const access = draftAccessRef.current || (await persistencePromiseRef.current);
    if (!access) {
      setPersistenceError("云端草稿尚未准备好，请稍后重试。");
      return;
    }

    try {
      setIsStampUploading(true);
      setSaveStatus("saving");
      const signingResponse = await fetch(`/api/postcards/${access.id}/stamp-upload`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-postcard-edit-token": access.editToken },
        body: JSON.stringify({ name: file.name, type: file.type, size: file.size }),
      });
      if (!signingResponse.ok) throw new Error(await readApiError(signingResponse, "无法准备邮票图片上传。"));
      const signed = (await signingResponse.json()) as { path: string; token: string };
      const supabase = createSupabaseBrowser();
      const { error: uploadError } = await supabase.storage.from("postcard-photos").uploadToSignedUrl(signed.path, signed.token, file, { contentType: file.type });
      if (uploadError) throw uploadError;
      updateDraft("stamp", { ...draft.stamp, template: "photo", imagePath: signed.path, imageUrl: URL.createObjectURL(file) });
      setSaveStatus("saved");
      setPersistenceError(null);
    } catch (stampFailure) {
      setSaveStatus("error");
      setPersistenceError(stampFailure instanceof Error ? stampFailure.message : "邮票图片上传失败，请稍后重试。");
    } finally {
      setIsStampUploading(false);
    }
  }

  async function removePhoto() {
    releaseCurrentPhoto();
    updateDraft("photo", null);
    setError(null);
    const access = draftAccessRef.current;
    if (!access) return;
    try {
      setSaveStatus("saving");
      const response = await fetch(`/api/postcards/${access.id}`, {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          "x-postcard-edit-token": access.editToken,
        },
        body: JSON.stringify({ photoPath: null, photoName: "", photoType: "" }),
      });
      if (!response.ok) throw new Error("无法移除云端照片。");
      setSaveStatus("saved");
      setPersistenceError(null);
    } catch (removeFailure) {
      setSaveStatus("error");
      setPersistenceError(removeFailure instanceof Error ? removeFailure.message : "云端照片未能移除，请稍后重试。");
    }
  }

  function handlePreviewError() {
    releaseCurrentPhoto();
    updateDraft("photo", null);
    setError("无法读取这张图片，请确认文件没有损坏后重新选择。");
  }

  async function publishPostcard() {
    const access = draftAccessRef.current;
    if (!access) {
      setPersistenceError("云端草稿尚未准备好，暂时不能生成链接。");
      return;
    }
    if (isPhotoUploading) {
      setPersistenceError("照片仍在上传，请等待显示“已保存到云端”后再寄出。");
      return;
    }
    if (draft.photo && !draft.photo.storagePath) {
      setPersistenceError("这张照片目前只存在于当前页面，请重新选择并等待上传成功后再寄出。");
      return;
    }

    try {
      setIsPublishing(true);
      setPersistenceError(null);
      await saveQueueRef.current;
      if (!revokedUrl) {
        const saveResponse = await fetch(`/api/postcards/${access.id}`, {
          method: "PATCH",
          headers: {
            "content-type": "application/json",
            "x-postcard-edit-token": access.editToken,
          },
          body: JSON.stringify({
            stage: "preview",
            layout: draft.layout,
            frontCaption: "",
            message: draft.message,
            messageMode: draft.messageMode,
            handwriting: draft.handwriting,
            stamp: draft.stamp,
            senderName: draft.senderName,
            recipientName: draft.recipientName,
          }),
        });
        if (!saveResponse.ok) throw new Error("发布前保存失败。");
      }

      const response = await fetch(`/api/postcards/${access.id}/publish`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-postcard-edit-token": access.editToken },
        body: JSON.stringify({ requirePhoto: Boolean(draft.photo) }),
      });
      if (!response.ok) throw new Error(await readApiError(response, "生成分享链接失败。"));
      const payload = (await response.json()) as { publicSlug: string };
      setShareUrl(`${window.location.origin}/p/${payload.publicSlug}`);
      setRevokedUrl(null);
      setContinueNotice(true);
      setSaveStatus("saved");
      const now = new Date().toISOString();
      upsertPostcardHistory({ id: access.id, editToken: access.editToken, publicSlug: payload.publicSlug, revokedSlugs: [], status: "published", recipientName: draft.recipientName, frontCaption: "", createdAt: now, updatedAt: now });
    } catch (publishFailure) {
      setPersistenceError(publishFailure instanceof Error ? publishFailure.message : "暂时无法生成链接，请稍后重试。");
    } finally {
      setIsPublishing(false);
    }
  }

  async function revokePostcard() {
    const access = draftAccessRef.current;
    if (!access || !shareUrl) return;
    if (!window.confirm("撤回后，当前分享链接将停止访问。已经看过或保存的内容无法收回。确定撤回吗？")) return;
    try {
      setPersistenceError(null);
      const response = await fetch(`/api/postcards/${access.id}/revoke`, { method: "POST", headers: { "x-postcard-edit-token": access.editToken } });
      if (!response.ok) throw new Error(await readApiError(response, "撤回失败。"));
      const payload = (await response.json()) as { publicSlug: string };
      const oldUrl = `${window.location.origin}/p/${payload.publicSlug}`;
      setRevokedUrl(oldUrl);
      setShareUrl(null);
      const now = new Date().toISOString();
      upsertPostcardHistory({ id: access.id, editToken: access.editToken, publicSlug: payload.publicSlug, revokedSlugs: [payload.publicSlug], status: "revoked", recipientName: draft.recipientName, frontCaption: "", createdAt: now, updatedAt: now });
    } catch (revokeFailure) {
      setPersistenceError(revokeFailure instanceof Error ? revokeFailure.message : "暂时无法撤回，请稍后重试。");
    }
  }

  async function copyShareUrl() {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setIsLinkCopied(true);
      window.setTimeout(() => setIsLinkCopied(false), 2_000);
    } catch {
      setPersistenceError("无法自动复制链接，请检查浏览器的剪贴板权限。");
    }
  }

  const isPreview = draft.stage === "preview";
  const hasUnpersistedPhoto = Boolean(draft.photo && !draft.photo.storagePath);

  return (
    <>
      <nav className="mt-8 sm:mt-9" aria-label="明信片制作步骤">
        <ol className="grid grid-cols-2 overflow-hidden rounded-2xl border border-ink/10 bg-white/35">
          {stages.map((stage, index) => {
            const isCurrent = stage.id === draft.stage;
            return (
              <li key={stage.id} className={`relative min-w-0 ${index > 0 ? "border-l border-ink/10" : ""} ${isCurrent ? "bg-white/55" : "text-ink-soft"}`} aria-current={isCurrent ? "step" : undefined}>
                <button
                  type="button"
                  onClick={() => goToStage(stage.id)}
                  className="flex min-h-16 w-full items-center justify-center px-1.5 py-3 text-center sm:block sm:min-h-0 sm:px-6 sm:py-5 sm:text-left"
                  aria-label={`切换到${stage.label}`}
                >
                  <span className="flex min-w-0 flex-col items-center gap-1.5 sm:flex-row sm:gap-3">
                    <span className={`grid size-7 shrink-0 place-items-center rounded-full text-[11px] font-bold sm:size-8 ${isCurrent ? "bg-post-red text-white" : "border border-ink/15"}`}>{stage.number}</span>
                    <span className={`text-xs font-semibold leading-4 sm:text-base ${isCurrent ? "text-ink" : ""}`}>{stage.label}</span>
                  </span>
                  <span className="mt-2 hidden text-sm leading-6 sm:block">{stage.description}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>
      <div className="mt-3 text-right text-xs text-ink-soft" role="status" aria-live="polite">
        {saveStatus === "saving" ? "正在保存草稿…" : saveStatus === "saved" ? "草稿已保存" : saveStatus === "error" ? "云端保存未完成" : "正在准备云端草稿…"}
      </div>
      {persistenceError ? <p className="mt-3 rounded-xl border border-post-red/20 bg-post-red/8 px-4 py-3 text-sm leading-6 text-post-red" role="alert">{persistenceError}</p> : null}

      {isPreview ? (
        <section key={draft.stage} className="stage-panel-enter mx-auto mt-7 w-full max-w-6xl rounded-3xl border border-ink/10 bg-white/45 p-5 shadow-[0_16px_45px_rgba(49,43,37,0.06)] sm:p-8 lg:p-10" aria-labelledby="preview-title">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-bold tracking-[0.16em] text-post-red">最终检查</p>
              <h2 id="preview-title" className="mt-2 text-2xl font-semibold tracking-[-0.03em] sm:text-3xl">预览你的明信片</h2>
              <p className="mt-2 text-sm leading-6 text-ink-muted">确认照片、文字和版式都符合心意。</p>
            </div>
          </div>

          <div className="create-workspace postcard-light-stage mt-6 rounded-3xl border border-ink/10 p-3 sm:p-8 lg:p-10">
            <CombinedPostcardCanvas draft={draft} onPhotoError={handlePreviewError} />
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <button type="button" onClick={() => goToStage("back")} className="button-secondary w-full">返回编辑</button>
            <button type="button" onClick={publishPostcard} disabled={isPublishing || isPhotoUploading || hasUnpersistedPhoto || Boolean(shareUrl)} className="button-primary w-full disabled:cursor-not-allowed disabled:opacity-60">{isPhotoUploading ? "照片上传中…" : isPublishing ? "正在生成链接…" : shareUrl ? "已生成链接" : revokedUrl ? "重新发布并生成新链接" : "确认并生成链接"}</button>
          </div>
          {hasUnpersistedPhoto ? <p className="mt-3 rounded-xl border border-post-red/20 bg-post-red/8 px-4 py-3 text-sm leading-6 text-post-red" role="alert">照片尚未保存到云端。请返回照片与版式重新选择照片，并等待状态显示“已保存到云端”后再寄出。</p> : null}
          {continueNotice && shareUrl ? (
            <div role="status" className="mt-4 rounded-2xl border border-post-red/15 bg-post-red/8 px-4 py-4 text-center text-sm leading-6 text-ink-muted">
              <p>明信片已经发布，可以把下面的链接发给对方。</p>
              <div className="mx-auto mt-3 inline-flex max-w-full items-center rounded-xl border border-post-red/15 bg-white/55 p-1.5 pl-4">
                <a href={shareUrl} className="min-w-0 break-all py-1 text-left font-semibold text-post-red underline decoration-post-red/30 underline-offset-4">{shareUrl}</a>
                <button type="button" onClick={copyShareUrl} aria-label={isLinkCopied ? "链接已复制" : "复制链接"} title={isLinkCopied ? "已复制" : "复制链接"} className={`ml-2 grid size-9 shrink-0 place-items-center rounded-lg transition-colors ${isLinkCopied ? "bg-post-red/10 text-post-red" : "text-ink-soft hover:bg-ink/5 hover:text-post-red"}`}>
                  <CopyIcon copied={isLinkCopied} />
                </button>
              </div>
              <p className="mt-3 text-xs text-ink-soft">{openedAt ? "对方已经打开过这张明信片。" : "等待对方打开明信片。"}</p>
              <div className="mt-4 flex flex-col justify-center gap-2 sm:flex-row"><button type="button" onClick={revokePostcard} className="button-secondary min-h-11 text-post-red">撤回这张明信片</button><button type="button" onClick={() => { window.localStorage.removeItem(ACTIVE_DRAFT_STORAGE_KEY); window.location.reload(); }} className="button-secondary min-h-11">制作一张新的明信片</button></div>
            </div>
          ) : null}
          {continueNotice && revokedUrl && !shareUrl ? (
            <div role="status" className="mt-4 rounded-2xl border border-ink/10 bg-white/45 px-4 py-4 text-center text-sm leading-6 text-ink-muted"><p className="font-semibold text-post-red">分享链接已撤回</p><a href={revokedUrl} target="_blank" rel="noreferrer" className="mt-2 inline-block break-all underline underline-offset-4">查看撤回后的页面</a><p className="mt-2 text-xs text-ink-soft">需要再次寄出时，请点击“重新发布并生成新链接”。旧链接不会恢复。</p></div>
          ) : null}
        </section>
      ) : (
      <div key={draft.stage} className="stage-panel-enter mx-auto mt-7 w-full max-w-6xl">
        <input id={PHOTO_INPUT_ID} type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" className="sr-only" onChange={handlePhotoChange} aria-describedby="photo-error" />
        <input id={STAMP_INPUT_ID} type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" className="sr-only" onChange={handleStampPhotoChange} />
        <section className="postcard-editor-layout" aria-labelledby="canvas-title">
          <div className="postcard-editor-heading mb-3 flex items-center justify-between px-1">
            <div><p className="text-xs font-bold tracking-[0.16em] text-ink-soft">工作区</p><h2 id="canvas-title" className="mt-1 text-lg font-semibold">完整明信片</h2></div>
            <span className="text-xs text-ink-soft">{draft.layout === "landscape" ? "横版" : "竖版"}</span>
          </div>
          <div className="postcard-editor-toolbar mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-ink/10 bg-white/40 p-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="grid grid-cols-2 rounded-full bg-paper/80 p-1" aria-label="明信片版式">
                {(["landscape", "portrait"] as PostcardLayout[]).map((layout) => <button key={layout} type="button" onClick={() => updateDraft("layout", layout)} aria-pressed={draft.layout === layout} className={`min-h-9 rounded-full px-4 text-sm font-semibold transition-colors ${draft.layout === layout ? "bg-post-red text-white shadow-sm" : "text-ink-muted hover:text-ink"}`}>{layout === "landscape" ? "横版" : "竖版"}</button>)}
              </div>
              {draft.photo ? <button type="button" onClick={removePhoto} className="min-h-9 rounded-full border border-ink/15 px-4 text-sm font-semibold text-ink-muted hover:border-post-red/35 hover:text-post-red">移除照片</button> : null}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="grid grid-cols-2 rounded-full bg-paper/80 p-1" aria-label="正文输入方式">
                {(["text", "handwriting"] as MessageMode[]).map((mode) => (
                  <button key={mode} type="button" onClick={() => updateDraft("messageMode", mode)} aria-pressed={draft.messageMode === mode} className={`min-h-9 rounded-full px-4 text-sm font-semibold transition-colors ${draft.messageMode === mode ? "bg-post-red text-white shadow-sm" : "text-ink-muted hover:text-ink"}`}>
                    {mode === "text" ? "键盘输入" : "手写输入"}
                  </button>
                ))}
              </div>
              {draft.messageMode === "handwriting" ? (
                <div className="flex flex-wrap gap-2">
                  {(["pen", "eraser"] as HandwritingTool[]).map((tool) => <button key={tool} type="button" onClick={() => setHandwritingTool(tool)} aria-pressed={handwritingTool === tool} className={`min-h-9 rounded-full border px-4 text-sm font-semibold ${handwritingTool === tool ? "border-post-red bg-post-red text-white" : "border-ink/15 text-ink-muted"}`}>{tool === "pen" ? "画笔" : "橡皮擦"}</button>)}
                  <button type="button" disabled={draft.handwriting.length === 0} onClick={() => updateDraft("handwriting", draft.handwriting.slice(0, -1))} className="min-h-9 rounded-full border border-ink/15 px-4 text-sm font-semibold text-ink-muted disabled:cursor-not-allowed disabled:opacity-40">撤销</button>
                  <button type="button" disabled={draft.handwriting.length === 0} onClick={() => updateDraft("handwriting", [])} className="min-h-9 rounded-full border border-ink/15 px-4 text-sm font-semibold text-post-red disabled:cursor-not-allowed disabled:opacity-40">清空</button>
                </div>
              ) : null}
            </div>
          </div>
          {error ? <p id="photo-error" role="alert" className="postcard-editor-error mb-3 rounded-xl border border-post-red/20 bg-post-red/8 px-4 py-3 text-sm leading-6 text-post-red">{error}</p> : <span id="photo-error" className="postcard-editor-error" />}
          {isStampEditorOpen ? (
            <section className="postcard-stamp-controls mb-3 rounded-2xl border border-post-red/20 bg-white/65 p-4 shadow-[0_12px_30px_rgba(49,43,37,0.08)]" aria-label="自定义邮票">
              <div className="flex items-center justify-between gap-3">
                <div><p className="text-xs font-bold tracking-[0.14em] text-post-red">邮票 DIY</p><h3 className="mt-1 font-semibold">设计你的专属邮票</h3></div>
                <button type="button" onClick={() => { setIsStampEditorOpen(false); setIsStampPreviewFocused(false); }} className="min-h-9 rounded-full border border-ink/15 px-4 text-sm font-semibold text-ink-muted">完成</button>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-6">
                {([
                  ["classic", "经典红"], ["green", "墨绿"], ["indigo", "靛蓝"], ["brown", "暖棕"], ["photo", "照片"], ["date", "日期"],
                ] as Array<[StampTemplate, string]>).map(([template, label]) => (
                  <button key={template} type="button" onClick={() => updateDraft("stamp", { ...draft.stamp, template, ...(template === "date" && draft.stamp.mainText === "24" ? { mainText: new Date().toLocaleDateString("zh-CN", { month: "2-digit", day: "2-digit" }).replace("/", ".") } : {}) })} className={`min-h-10 rounded-xl border px-2 text-xs font-semibold transition-colors ${draft.stamp.template === template ? "border-post-red bg-post-red text-white" : "border-ink/10 bg-paper/70 text-ink-muted hover:border-post-red/30"}`}>{label}</button>
                ))}
              </div>
              {draft.stamp.template === "photo" ? (
                <label htmlFor={STAMP_INPUT_ID} className="mt-4 flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-dashed border-ink/20 bg-paper/60 px-4 text-sm font-semibold text-ink-muted hover:border-post-red/40">
                  {isStampUploading ? "图片上传中…" : draft.stamp.imageUrl ? "更换邮票图片" : "上传邮票图片"}
                </label>
              ) : null}
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <label className="text-xs font-semibold text-ink-soft">顶部文字
                  <input value={draft.stamp.topText} maxLength={12} onChange={(event) => updateDraft("stamp", { ...draft.stamp, topText: event.target.value })} className="mt-1.5 w-full rounded-xl border border-ink/10 bg-white px-3 py-2.5 text-sm text-ink outline-none focus:border-post-red/50" />
                </label>
                <label className="text-xs font-semibold text-ink-soft">主文字
                  <input value={draft.stamp.mainText} maxLength={10} onChange={(event) => updateDraft("stamp", { ...draft.stamp, mainText: event.target.value })} className="mt-1.5 w-full rounded-xl border border-ink/10 bg-white px-3 py-2.5 text-sm text-ink outline-none focus:border-post-red/50" />
                </label>
                <label className="text-xs font-semibold text-ink-soft">底部文字
                  <input value={draft.stamp.bottomText} maxLength={12} onChange={(event) => updateDraft("stamp", { ...draft.stamp, bottomText: event.target.value })} className="mt-1.5 w-full rounded-xl border border-ink/10 bg-white px-3 py-2.5 text-sm text-ink outline-none focus:border-post-red/50" />
                </label>
              </div>
              <div className="mt-5 border-t border-ink/10 pt-4">
                <div className="flex items-center justify-between gap-3"><div><p className="text-xs font-bold tracking-[0.14em] text-post-red">邮戳 DIY</p><p className="mt-1 text-xs text-ink-soft">设置完成后，亲手把邮戳盖在邮票旁。</p></div></div>
                <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
                  <label className="text-xs font-semibold text-ink-soft">邮局文字
                    <input value={draft.stamp.postmark.text} maxLength={8} onChange={(event) => updateDraft("stamp", { ...draft.stamp, postmark: { ...draft.stamp.postmark, text: event.target.value, applied: false } })} className="mt-1.5 w-full rounded-xl border border-ink/10 bg-white px-3 py-2.5 text-sm text-ink outline-none focus:border-post-red/50" />
                  </label>
                  <label className="text-xs font-semibold text-ink-soft">邮戳日期
                    <input value={draft.stamp.postmark.date} maxLength={12} placeholder={new Date().toLocaleDateString("zh-CN")} onChange={(event) => updateDraft("stamp", { ...draft.stamp, postmark: { ...draft.stamp.postmark, date: event.target.value, applied: false } })} className="mt-1.5 w-full rounded-xl border border-ink/10 bg-white px-3 py-2.5 text-sm text-ink outline-none placeholder:text-ink-soft focus:border-post-red/50" />
                  </label>
                  <div className="text-xs font-semibold text-ink-soft">印泥颜色
                    <div className="mt-1.5 flex h-[42px] items-center gap-2">
                      {(["red", "blue", "brown"] as const).map((color) => <button key={color} type="button" onClick={() => updateDraft("stamp", { ...draft.stamp, postmark: { ...draft.stamp.postmark, color, applied: false } })} aria-label={`${color}印泥`} aria-pressed={draft.stamp.postmark.color === color} className={`size-8 rounded-full border-2 ${draft.stamp.postmark.color === color ? "border-ink ring-2 ring-ink/10" : "border-white"}`} style={{ backgroundColor: color === "red" ? "#b8493f" : color === "blue" ? "#4f6686" : "#8a6047" }} />)}
                    </div>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="button" onClick={() => updateDraft("stamp", { ...draft.stamp, postmark: { ...draft.stamp.postmark, applied: true, date: draft.stamp.postmark.date || new Date().toLocaleDateString("zh-CN") } })} className="button-primary min-h-10 px-5 py-2 text-sm">盖上邮戳</button>
                  {draft.stamp.postmark.applied ? <button type="button" onClick={() => updateDraft("stamp", { ...draft.stamp, postmark: { ...draft.stamp.postmark, applied: false } })} className="button-secondary min-h-10 px-5 py-2 text-sm">移除邮戳</button> : null}
                </div>
              </div>
              <button type="button" onClick={() => updateDraft("stamp", DEFAULT_STAMP)} className="mt-4 text-sm font-semibold text-post-red underline decoration-post-red/25 underline-offset-4">恢复默认邮票</button>
            </section>
          ) : null}
          <div className={`postcard-editor-preview create-workspace postcard-light-stage rounded-3xl border border-ink/10 p-5 sm:p-8 lg:p-10 ${isStampPreviewFocused ? "is-stamp-focused" : ""}`}>
            <div className="postcard-preview-zoom-content">
              <CombinedPostcardCanvas draft={draft} photoInputId={PHOTO_INPUT_ID} onPhotoError={handlePreviewError} onMessageChange={(message) => updateDraft("message", message)} onHandwritingChange={(strokes) => updateDraft("handwriting", strokes)} handwritingTool={handwritingTool} onEditStamp={() => { setIsStampEditorOpen(true); setIsStampPreviewFocused(true); }} onSenderNameChange={(senderName) => updateDraft("senderName", senderName)} onRecipientNameChange={(recipientName) => updateDraft("recipientName", recipientName)} />
            </div>
            {isStampPreviewFocused ? <button type="button" onClick={() => setIsStampPreviewFocused(false)} className="postcard-preview-reset button-secondary" aria-label="回到完整明信片预览">回到全图</button> : null}
          </div>
          <div className="postcard-editor-action mt-5 flex justify-end"><button type="button" onClick={() => goToStage("preview")} className="button-primary min-w-48">预览明信片</button></div>
        </section>
      </div>
      )}
    </>
  );
}

export function PostcardViewer({ postcard }: { postcard: Readonly<PersistedPostcard> }) {
  const [isSavingImage, setIsSavingImage] = useState(false);
  const [saveImageError, setSaveImageError] = useState<string | null>(null);
  const draft: PostcardDraft = {
    stage: "preview",
    layout: postcard.layout,
    photo: postcard.photo,
    frontCaption: "",
    message: postcard.message,
    messageMode: postcard.messageMode,
    handwriting: postcard.handwriting,
    stamp: postcard.stamp,
    senderName: postcard.senderName,
    recipientName: postcard.recipientName,
  };

  async function saveKeepsakeImage() {
    try {
      setIsSavingImage(true);
      setSaveImageError(null);
      let frameColor = "#c7d7d8";
      if (postcard.photo?.objectUrl) {
        try {
          frameColor = await dominantPhotoColor(postcard.photo.objectUrl);
        } catch {
          // Keep the neutral fallback when a remote image blocks pixel access.
        }
      }
      const response = await fetch(`/api/postcards/public/${postcard.publicSlug}/keepsake?frameColor=${encodeURIComponent(frameColor)}`);
      if (!response.ok) throw new Error(await readApiError(response, "暂时无法生成图片。"));
      const svgUrl = URL.createObjectURL(await response.blob());
      const image = new window.Image();
      image.src = svgUrl;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("当前浏览器不支持图片导出。");
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(svgUrl);
      const png = await new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("图片生成失败。")), "image/png"));
      const downloadUrl = URL.createObjectURL(png);
      const anchor = document.createElement("a");
      anchor.href = downloadUrl;
      anchor.download = `珍藏的明信片-${postcard.publicSlug.slice(0, 8)}.png`;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1_000);
    } catch (failure) {
      setSaveImageError(failure instanceof Error ? failure.message : "暂时无法生成图片。");
    } finally {
      setIsSavingImage(false);
    }
  }

  return (
    <section className="mx-auto w-full max-w-5xl rounded-3xl border border-ink/10 bg-white/45 p-5 shadow-[0_16px_45px_rgba(49,43,37,0.06)] sm:p-8 lg:p-10" aria-label="收到的电子明信片">
      <div>
        <div>
          <p className="text-xs font-bold tracking-[0.16em] text-post-red">一封抵达的问候</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-[-0.03em] sm:text-3xl">{postcard.recipientName ? `给 ${postcard.recipientName} 的明信片` : "你收到一张电子明信片"}</h1>
        </div>
      </div>
      <div className="create-workspace postcard-light-stage mt-6 rounded-3xl border border-ink/10 p-3 sm:p-8 lg:p-10">
        <DeliveryPostcardPreview draft={draft} onPhotoError={() => undefined} />
      </div>
      <div className="mt-6 text-center">
        <button type="button" onClick={saveKeepsakeImage} disabled={isSavingImage} className="button-secondary min-h-11 px-5 text-sm disabled:cursor-wait disabled:opacity-60"><DownloadIcon />{isSavingImage ? "正在生成图片…" : "保存为图片"}</button>
        {saveImageError ? <p role="alert" className="mt-3 text-sm text-post-red">{saveImageError}</p> : null}
      </div>
    </section>
  );
}
