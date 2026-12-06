"use client";

import Image from "next/image";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import type { PostcardDraft, PostcardPhoto, PostcardStage } from "@/types/postcard";

type PostcardSide = "front" | "back";

const MAX_PHOTO_SIZE = 15 * 1024 * 1024;
const ACCEPTED_PHOTO_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const ACCEPTED_PHOTO_EXTENSIONS = new Set(["jpg", "jpeg", "png", "webp"]);
const PHOTO_INPUT_ID = "postcard-photo";

const stages: Array<{
  id: PostcardStage;
  number: string;
  label: string;
  description: string;
}> = [
  { id: "front", number: "01", label: "正面", description: "选择照片与正面短句" },
  { id: "back", number: "02", label: "反面", description: "写下正文与署名" },
  { id: "preview", number: "03", label: "预览", description: "检查明信片的正反面" },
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

function ReplaceIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4" fill="none">
      <path d="M15.5 7A6 6 0 0 0 5.2 5.2L3.5 7M4.5 13a6 6 0 0 0 10.3 1.8l1.7-1.8M3.5 3.8V7h3.2m9.8 9.2V13h-3.2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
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

function getBackMessageTypography(message: string) {
  const characterCount = Array.from(message).length;
  const paragraphs = message.split("\n");
  const estimatedLines = paragraphs.reduce(
    (total, paragraph) => total + Math.max(1, Math.ceil(Array.from(paragraph).length / 17)),
    0,
  );

  if (characterCount > 100 || estimatedLines > 6) {
    return { fontSize: 2.32, lineHeight: 1.58, placement: "justify-start pt-[1.6cqw]" };
  }

  if (characterCount > 40 || estimatedLines > 3) {
    return { fontSize: 2.58, lineHeight: 1.7, placement: "justify-center py-[2cqw]" };
  }

  return { fontSize: 2.8, lineHeight: 1.78, placement: "justify-start pt-[4cqw]" };
}

function BackLetterContent({ message, senderName }: { message: string; senderName: string }) {
  const messageAreaRef = useRef<HTMLDivElement>(null);
  const messageRef = useRef<HTMLParagraphElement>(null);
  const displayedMessage = message || "在这里写下想说的话。";
  const typography = getBackMessageTypography(message);

  useLayoutEffect(() => {
    const messageArea = messageAreaRef.current;
    const element = messageRef.current;
    if (!messageArea || !element) return;

    const fitMessage = () => {
      let fontSize = typography.fontSize;
      element.style.fontSize = `${fontSize}cqw`;
      element.style.lineHeight = String(typography.lineHeight);

      while (
        (element.scrollHeight > messageArea.clientHeight + 1 || element.scrollWidth > messageArea.clientWidth + 1) &&
        fontSize > 1.55
      ) {
        fontSize = Math.max(1.55, fontSize - 0.06);
        const scaleReduction = (typography.fontSize - fontSize) / typography.fontSize;
        element.style.fontSize = `${fontSize}cqw`;
        element.style.lineHeight = String(Math.max(1.4, typography.lineHeight - scaleReduction * 0.7));
      }
    };

    fitMessage();
    const resizeObserver = new ResizeObserver(fitMessage);
    resizeObserver.observe(messageArea);

    return () => resizeObserver.disconnect();
  }, [displayedMessage, typography.fontSize, typography.lineHeight]);

  return (
    <>
      <div ref={messageAreaRef} className={`flex min-h-0 flex-1 ${typography.placement}`}>
        <p
          ref={messageRef}
          className={`w-full whitespace-pre-wrap break-words font-serif [overflow-wrap:anywhere] ${message ? "text-ink-muted" : "italic text-ink-soft"}`}
          style={{ fontSize: `${typography.fontSize}cqw`, lineHeight: typography.lineHeight }}
        >
          {displayedMessage}
        </p>
      </div>
      {senderName ? (
        <p className="mt-[1.8cqw] shrink-0 break-words text-right font-serif text-[2.1cqw] leading-[1.45] italic text-ink [overflow-wrap:anywhere]">
          —— {senderName}
        </p>
      ) : null}
    </>
  );
}

function PostcardFrontCanvas({
  draft,
  photoInputId,
  onPhotoError,
}: {
  draft: Readonly<PostcardDraft>;
  photoInputId?: string;
  onPhotoError: () => void;
}) {
  return (
    <div className="relative mx-auto aspect-[1.48/1] w-full max-w-2xl overflow-hidden rounded-[1.1rem] border border-ink/10 bg-[#fffaf0] shadow-[0_22px_55px_rgba(49,43,37,0.16)]">
      {draft.photo ? (
        <>
          <Image src={draft.photo.objectUrl} alt="明信片正面照片预览" fill unoptimized sizes="(max-width: 1024px) 100vw, 672px" className="object-cover" onError={onPhotoError} />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/5" />
          {draft.frontCaption ? <p className="pointer-events-none absolute inset-x-[7%] bottom-[7%] break-words font-serif text-[clamp(1rem,3.2vw,1.65rem)] italic text-white drop-shadow-sm [overflow-wrap:anywhere]">{draft.frontCaption}</p> : null}
        </>
      ) : photoInputId ? (
        <label htmlFor={photoInputId} className="absolute inset-[5.5%] flex cursor-pointer flex-col items-center justify-center gap-3 border border-dashed border-ink/15 text-center text-ink-soft transition-colors hover:border-post-red/35 hover:text-post-red">
          <span className="grid size-12 place-items-center rounded-full bg-ink/5"><PhotoIcon /></span><span><span className="block text-sm font-semibold text-ink">点击选择照片</span><span className="mt-1 block text-xs">照片将自动填满明信片正面</span></span>
        </label>
      ) : (
        <div className="absolute inset-[5.5%] flex flex-col items-center justify-center gap-3 border border-dashed border-ink/15 text-center text-ink-soft">
          <span className="grid size-12 place-items-center rounded-full bg-ink/5"><PhotoIcon /></span>
          <span className="text-sm font-semibold text-ink">尚未选择照片</span>
        </div>
      )}
    </div>
  );
}

function PostcardBackCanvas({ draft }: { draft: Readonly<PostcardDraft> }) {
  return (
    <div className="postcard relative mx-auto aspect-[1.48/1] w-full max-w-2xl overflow-hidden shadow-[0_22px_55px_rgba(49,43,37,0.16)]">
      <div className="absolute inset-[5.5%] flex border border-ink/10 p-[3.8cqw]">
        <div className="flex min-w-0 flex-[1.15] flex-col border-r border-ink/15 pr-[3.4cqw]">
          <BackLetterContent message={draft.message} senderName={draft.senderName} />
        </div>
        <div className="flex flex-1 flex-col items-end pl-[3.4cqw]">
          <div className="stamp grid shrink-0 place-items-center"><div className="grid h-[84%] w-[84%] place-items-center border border-white/70 text-center text-paper"><span className="stamp-label tracking-[0.12em]">POSTCARD</span><span className="stamp-number font-serif italic">24</span><span className="stamp-meta tracking-[0.16em]">MOMENTS</span></div></div>
          <div className="mt-auto w-full space-y-[3cqw] pb-[1cqw]" aria-label="地址书写区域"><span className="block h-px bg-ink/15" /><span className="block h-px bg-ink/15" /><span className="block h-px bg-ink/15" /></div>
        </div>
      </div>
    </div>
  );
}

export function PostcardFrontWorkspace({ initialDraft }: { initialDraft: Readonly<PostcardDraft> }) {
  const [draft, setDraft] = useState<PostcardDraft>({ ...initialDraft });
  const [previewSide, setPreviewSide] = useState<PostcardSide>("front");
  const [continueNotice, setContinueNotice] = useState(false);
  const [photoSize, setPhotoSize] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const objectUrlRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    };
  }, []);

  function updateDraft<K extends keyof PostcardDraft>(field: K, value: PostcardDraft[K]) {
    setDraft((current) => ({ ...current, [field]: value }));
  }

  function goToStage(stage: PostcardStage) {
    if (stage === "preview") {
      setPreviewSide("front");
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
    setPhotoSize(file.size);
    setError(null);
  }

  function removePhoto() {
    releaseCurrentPhoto();
    updateDraft("photo", null);
    setPhotoSize(null);
    setError(null);
  }

  function handlePreviewError() {
    releaseCurrentPhoto();
    updateDraft("photo", null);
    setPhotoSize(null);
    setError("无法读取这张图片，请确认文件没有损坏后重新选择。");
  }

  const isPreview = draft.stage === "preview";
  const isFront = draft.stage === "front";

  return (
    <>
      <nav className="mt-8 sm:mt-9" aria-label="明信片制作步骤">
        <ol className="grid grid-cols-3 overflow-hidden rounded-2xl border border-ink/10 bg-white/35">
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

      {isPreview ? (
        <section className="mx-auto mt-7 w-full max-w-5xl rounded-3xl border border-ink/10 bg-white/45 p-5 shadow-[0_16px_45px_rgba(49,43,37,0.06)] sm:p-8 lg:p-10" aria-labelledby="preview-title">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-bold tracking-[0.16em] text-post-red">最终检查</p>
              <h2 id="preview-title" className="mt-2 text-2xl font-semibold tracking-[-0.03em] sm:text-3xl">预览你的明信片</h2>
              <p className="mt-2 text-sm leading-6 text-ink-muted">切换正反面，确认照片和文字都符合心意。</p>
            </div>
            <div className="grid grid-cols-2 rounded-full border border-ink/10 bg-paper/70 p-1" aria-label="切换明信片正反面">
              {(["front", "back"] as const).map((side) => {
                const isActive = previewSide === side;
                const label = side === "front" ? "正面" : "反面";
                return <button key={side} type="button" onClick={() => setPreviewSide(side)} aria-pressed={isActive} className={`min-h-11 rounded-full px-6 text-sm font-semibold transition-colors ${isActive ? "bg-post-red text-white shadow-sm" : "text-ink-muted hover:text-ink"}`}>{label}</button>;
              })}
            </div>
          </div>

          <div className="create-workspace mt-6 rounded-3xl border border-ink/10 p-3 sm:p-8 lg:p-10">
            {previewSide === "front" ? <PostcardFrontCanvas draft={draft} onPhotoError={handlePreviewError} /> : <PostcardBackCanvas draft={draft} />}
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto]">
            <button type="button" onClick={() => goToStage("front")} className="button-secondary w-full">编辑正面</button>
            <button type="button" onClick={() => goToStage("back")} className="button-secondary w-full">编辑反面</button>
            <button type="button" onClick={() => setContinueNotice(true)} className="button-primary w-full sm:col-span-2 lg:col-span-1 lg:min-w-40">确认，继续</button>
          </div>
          {continueNotice ? <p role="status" className="mt-4 rounded-2xl border border-post-red/15 bg-post-red/8 px-4 py-3 text-center text-sm leading-6 text-ink-muted">明信片已确认。后续寄送流程将在下一阶段开放。</p> : null}
        </section>
      ) : (
      <div className="mt-7 grid gap-6 lg:grid-cols-[minmax(0,0.78fr)_minmax(0,1.22fr)] lg:items-start">
        <section className="rounded-3xl border border-ink/10 bg-white/45 p-5 shadow-[0_16px_45px_rgba(49,43,37,0.06)] sm:p-7" aria-labelledby="current-stage-title">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-bold tracking-[0.16em] text-post-red">当前步骤 · {isFront ? "01" : "02"}</p>
              <h2 id="current-stage-title" className="mt-2 text-2xl font-semibold tracking-[-0.03em]">{isFront ? "设计正面" : "编辑反面"}</h2>
            </div>
            <span className="rounded-full border border-post-red/20 bg-post-red/8 px-3 py-1 text-xs font-semibold text-post-red">{isFront ? "照片与短句" : "正文与署名"}</span>
          </div>

          <input id={PHOTO_INPUT_ID} type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" className="sr-only" onChange={handlePhotoChange} aria-describedby="photo-help photo-error" />

          {isFront ? (
            <div className="mt-7 space-y-4">
              {draft.photo ? (
                <div className="rounded-2xl border border-ink/10 bg-paper/60 p-4">
                  <div className="flex items-center gap-3">
                    <div className="relative size-16 shrink-0 overflow-hidden rounded-xl border border-ink/10 bg-paper-deep">
                      <Image src={draft.photo.objectUrl} alt="已选择照片的缩略图" fill unoptimized sizes="64px" className="object-cover" onError={handlePreviewError} />
                    </div>
                    <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-ink">{draft.photo.name}</p><p className="mt-1 text-xs text-ink-soft">{photoSize === null ? "本地照片" : formatFileSize(photoSize)} · 仅保存在当前页面</p></div>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <label htmlFor={PHOTO_INPUT_ID} className="button-secondary min-h-11 cursor-pointer px-3 text-sm"><ReplaceIcon />重新选择</label>
                    <button type="button" onClick={removePhoto} className="inline-flex min-h-11 items-center justify-center rounded-full border border-ink/15 px-3 text-sm font-semibold text-ink-muted transition-colors hover:border-post-red/35 hover:text-post-red">移除照片</button>
                  </div>
                </div>
              ) : (
                <label htmlFor={PHOTO_INPUT_ID} className="flex w-full cursor-pointer items-center gap-3 rounded-2xl border border-dashed border-ink/20 bg-paper/60 p-5 text-left text-ink-muted transition-colors hover:border-post-red/40 hover:bg-white/45 max-[359px]:gap-2.5 max-[359px]:p-4">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-ink/5"><PhotoIcon /></span>
                  <span className="min-w-0"><span className="block font-semibold text-ink">选择一张照片</span><span className="mt-1 block text-sm max-[359px]:whitespace-nowrap max-[359px]:text-[13px]">从相册或本地文件中选择</span></span>
                </label>
              )}

              <p id="photo-help" className="px-1 text-xs leading-5 text-ink-soft">支持 JPG、PNG、WebP，单张不超过 15 MB。照片不会上传到服务器。</p>
              {error ? <p id="photo-error" role="alert" className="rounded-xl border border-post-red/20 bg-post-red/8 px-4 py-3 text-sm leading-6 text-post-red">{error}</p> : <span id="photo-error" />}

              <div className="rounded-2xl border border-ink/10 bg-paper/55 p-5">
                <div className="flex items-center justify-between gap-3"><label className="text-xs font-bold tracking-[0.14em] text-ink-soft" htmlFor="front-caption">正面短句</label><span className="text-xs text-ink-soft">{draft.frontCaption.length}/30</span></div>
                <input id="front-caption" value={draft.frontCaption} onChange={(event) => updateDraft("frontCaption", event.target.value)} maxLength={30} enterKeyHint="done" className="mt-3 w-full rounded-xl border border-ink/10 bg-white/55 px-4 py-3 text-base text-ink outline-none transition-colors placeholder:text-ink-soft focus:border-post-red/50" placeholder="写一句想说的话" />
                <div className="mt-3 flex justify-end"><button type="button" onClick={() => updateDraft("frontCaption", "")} disabled={!draft.frontCaption} className="text-sm font-semibold text-ink-muted underline decoration-ink/20 underline-offset-4 disabled:cursor-not-allowed disabled:opacity-40">清空短句</button></div>
              </div>
            </div>
          ) : (
            <div className="mt-7 space-y-4">
              <label className="block rounded-2xl border border-ink/10 bg-paper/55 p-5" htmlFor="postcard-message">
                <span className="flex items-center justify-between gap-3"><span className="text-xs font-bold tracking-[0.14em] text-ink-soft">明信片正文</span><span className="text-xs text-ink-soft">{draft.message.length}/160</span></span>
                <textarea id="postcard-message" value={draft.message} onChange={(event) => updateDraft("message", event.target.value)} maxLength={160} rows={7} className="mt-3 w-full resize-none rounded-xl border border-ink/10 bg-white/55 px-4 py-3 text-base leading-7 text-ink outline-none transition-colors placeholder:text-ink-soft focus:border-post-red/50" placeholder="写下想对对方说的话……" />
              </label>
              <label className="block rounded-2xl border border-ink/10 bg-paper/55 p-5" htmlFor="sender-name">
                <span className="flex items-center justify-between gap-3"><span className="text-xs font-bold tracking-[0.14em] text-ink-soft">署名</span><span className="text-xs text-ink-soft">{draft.senderName.length}/20</span></span>
                <input id="sender-name" value={draft.senderName} onChange={(event) => updateDraft("senderName", event.target.value)} maxLength={20} enterKeyHint="done" className="mt-3 w-full rounded-xl border border-ink/10 bg-white/55 px-4 py-3 text-base text-ink outline-none transition-colors placeholder:text-ink-soft focus:border-post-red/50" placeholder="你的名字" />
              </label>
            </div>
          )}

          <div className="mt-7 border-t border-ink/10 pt-5">
            <p className="text-sm leading-7 text-ink-muted">{isFront ? "照片和短句会保留在当前页面中。" : "正文与署名会实时显示在右侧反面。"}</p>
            <button type="button" onClick={() => goToStage(isFront ? "back" : "preview")} className="button-primary mt-5 w-full">{isFront ? "下一步：编辑反面" : "下一步：最终预览"}</button>
            {!isFront ? <button type="button" onClick={() => goToStage("front")} className="button-secondary mt-3 w-full">返回编辑正面</button> : null}
          </div>
        </section>

        <section aria-labelledby="canvas-title">
          <div className="mb-3 flex items-center justify-between px-1">
            <div><p className="text-xs font-bold tracking-[0.16em] text-ink-soft">工作区</p><h2 id="canvas-title" className="mt-1 text-lg font-semibold">明信片{isFront ? "正面" : "反面"}</h2></div>
            <span className="text-xs text-ink-soft">固定比例 · 1.48 : 1</span>
          </div>
          <div className="create-workspace rounded-3xl border border-ink/10 p-5 sm:p-8 lg:p-10">
            {isFront ? <PostcardFrontCanvas draft={draft} photoInputId={PHOTO_INPUT_ID} onPhotoError={handlePreviewError} /> : <PostcardBackCanvas draft={draft} />}
          </div>
        </section>
      </div>
      )}
    </>
  );
}
