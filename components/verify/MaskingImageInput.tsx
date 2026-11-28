"use client";

import { PenLine, Trash2, Undo2 } from "lucide-react";
import { useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";

type Rect = { x: number; y: number; w: number; h: number };

export interface MaskingImageInputHandle {
  /** 마스킹이 적용된 업로드용 파일. 선택 안 했으면 null. PDF 는 원본 그대로. */
  getFile: () => Promise<File | null>;
  hasFile: () => boolean;
}

const MAX_SIDE = 2000; // 업로드 이미지 최대 변 길이(px)

/**
 * 인증 서류 이미지를 브라우저 캔버스에 띄우고, 드래그로 검은 사각형을 덧그려 민감정보를 가린다.
 * 서버에는 가려진 결과물(canvas.toBlob)만 올라간다. 원본은 브라우저 밖으로 나가지 않는다.
 */
export default function MaskingImageInput({
  label,
  required,
  ref,
}: {
  label: string;
  required?: boolean;
  ref?: React.Ref<MaskingImageInputHandle>;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [pdf, setPdf] = useState<File | null>(null);
  const [fileName, setFileName] = useState("");
  const [rects, setRects] = useState<Rect[]>([]);
  const [draft, setDraft] = useState<Rect | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);

  // 캔버스 다시 그리기: 원본 이미지 + 확정된 마스크 + 그리는 중인 마스크
  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !img) return;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#000";
    rects.forEach((r) => ctx.fillRect(r.x, r.y, r.w, r.h));
    if (draft) {
      ctx.fillStyle = "rgba(0,0,0,0.6)";
      ctx.fillRect(draft.x, draft.y, draft.w, draft.h);
    }
  }, [img, rects, draft]);

  useEffect(() => {
    redraw();
  }, [redraw]);

  function onFile(file: File | undefined) {
    setRects([]);
    setDraft(null);
    setImg(null);
    setPdf(null);
    setFileName(file?.name ?? "");
    if (!file) return;
    if (file.type === "application/pdf") {
      setPdf(file);
      return;
    }
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height));
      const canvas = canvasRef.current!;
      canvas.width = Math.round(image.width * scale);
      canvas.height = Math.round(image.height * scale);
      setImg(image);
      URL.revokeObjectURL(url);
    };
    image.src = url;
  }

  // 화면 좌표 → 캔버스 실제 픽셀 좌표
  function toCanvas(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current!;
    const box = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - box.left) * canvas.width) / box.width,
      y: ((e.clientY - box.top) * canvas.height) / box.height,
    };
  }

  function normalize(a: { x: number; y: number }, b: { x: number; y: number }): Rect {
    return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) };
  }

  useImperativeHandle(
    ref,
    () => ({
      hasFile: () => !!img || !!pdf,
      getFile: async () => {
        if (pdf) return pdf;
        const canvas = canvasRef.current;
        if (!img || !canvas) return null;
        // 마스크가 그려진 상태로 확정해서 내보낸다 (그리는 중인 사각형은 제외)
        const ctx = canvas.getContext("2d")!;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        ctx.fillStyle = "#000";
        rects.forEach((r) => ctx.fillRect(r.x, r.y, r.w, r.h));
        const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", 0.9));
        if (!blob) return null;
        const base = fileName.replace(/\.[^.]+$/, "") || "document";
        return new File([blob], `${base}-masked.jpg`, { type: "image/jpeg" });
      },
    }),
    [img, pdf, rects, fileName],
  );

  return (
    <div className="space-y-2">
      <label className="block">
        <span className="label">
          {label} {required && <span className="text-red-500">*</span>}
        </span>
        <input
          type="file"
          accept="image/*,application/pdf"
          className="block w-full text-sm"
          onChange={(e) => onFile(e.target.files?.[0])}
        />
      </label>

      {pdf && (
        <p className="rounded-xl bg-amber-50 p-2 text-xs text-amber-800">
          PDF는 화면에서 가릴 수 없어요. 민감정보를 미리 가린 PDF를 올리거나, 사진(이미지)으로 올려서 아래 도구로
          가려 주세요.
        </p>
      )}

      <div className={img ? "space-y-2" : "hidden"}>
        <p className="text-xs text-slate-600">
          <PenLine className="mr-1 inline-block h-4 w-4 align-[-3px]" aria-hidden />주민등록번호 뒷자리, 계좌번호 등 <b>가릴 부분을 손가락이나 마우스로 드래그</b>하면 검은 상자로 가려져요.
        </p>
        <canvas
          ref={canvasRef}
          className="w-full touch-none rounded-xl border border-slate-200 bg-slate-100"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            start.current = toCanvas(e);
          }}
          onPointerMove={(e) => {
            if (!start.current) return;
            setDraft(normalize(start.current, toCanvas(e)));
          }}
          onPointerUp={(e) => {
            if (!start.current) return;
            const r = normalize(start.current, toCanvas(e));
            start.current = null;
            setDraft(null);
            if (r.w > 4 && r.h > 4) setRects((prev) => [...prev, r]);
          }}
        />
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="btn-outline px-3 py-1.5 text-xs"
            disabled={rects.length === 0}
            onClick={() => setRects((prev) => prev.slice(0, -1))}
          >
            <Undo2 className="h-3.5 w-3.5" aria-hidden />되돌리기
          </button>
          <button
            type="button"
            className="btn-outline px-3 py-1.5 text-xs"
            disabled={rects.length === 0}
            onClick={() => setRects([])}
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden />초기화
          </button>
          <span className="text-xs text-slate-500">가린 곳 {rects.length}개</span>
        </div>
      </div>
    </div>
  );
}
