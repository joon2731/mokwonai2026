"use client";

import { CircleCheck, Lock, Paperclip, RefreshCw, TriangleAlert, Upload, X } from "lucide-react";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { formatDateTime } from "@/lib/format";
import type { DealType } from "@/lib/types";

const MAX_BYTES = 10 * 1024 * 1024;

/** 교대 진행 '집주인 동의' 단계의 증빙 업로드·열람 카드 (양도인·입주 희망자 모두 사용) */
export default function LandlordProof({
  handoverId,
  dealType,
  imageUrl,
  uploadedAt,
  uploaderName,
  canUpload,
  embedded = false,
}: {
  handoverId: string;
  dealType: DealType;
  /** 비공개 버킷의 10분짜리 서명 URL (없으면 null) */
  imageUrl: string | null;
  uploadedAt: string | null;
  uploaderName: string | null;
  canUpload: boolean;
  /** 교대 단계 카드 안에 넣을 때: 바깥 카드 테두리 대신 가벼운 상자로 */
  embedded?: boolean;
}) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [zoom, setZoom] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [, startTransition] = useTransition();

  async function upload(file: File | undefined) {
    if (!file) return;
    setError(null);
    if (!file.type.startsWith("image/")) return setError("이미지 파일(캡처·사진)만 올릴 수 있어요.");
    if (file.size > MAX_BYTES) return setError("파일은 10MB 이하여야 해요.");

    setUploading(true);
    const ext = (file.name.split(".").pop() ?? "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
    const path = `${handoverId}/${Date.now()}.${ext}`;
    const { error: upErr } = await supabase.storage
      .from("handover-proofs")
      .upload(path, file, { contentType: file.type, upsert: false });
    if (upErr) {
      setUploading(false);
      return setError(`업로드 실패: ${upErr.message}`);
    }
    const { error: rpcErr } = await supabase.rpc("set_landlord_proof", { p_id: handoverId, p_path: path });
    setUploading(false);
    if (rpcErr) return setError(rpcErr.message);
    startTransition(() => router.refresh());
  }

  return (
    <section className={embedded ? "space-y-3 rounded-xl border border-slate-200 bg-white p-3" : "card space-y-3"}>
      <div>
        <h2 className={`flex items-center gap-1.5 font-bold ${embedded ? "text-sm" : ""}`}><Paperclip className="h-4 w-4 text-slate-500" aria-hidden />집주인 동의 증빙</h2>
        <p className="text-xs leading-relaxed text-slate-500">
          {dealType === "sublease"
            ? "전대는 집주인의 서면 동의가 꼭 필요해요. 전대 동의서 사진을 올려 두세요."
            : "집주인의 계약 승계 동의 문자·카톡 캡처를 올려 두면 양쪽 모두 확인할 수 있어요."}{" "}
          <Lock className="mr-0.5 inline-block h-3.5 w-3.5 align-[-2px]" aria-hidden />교대 당사자(양도인·입주 희망자)만 볼 수 있어요.
        </p>
      </div>

      {imageUrl ? (
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setZoom(true)}
            className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-slate-200"
            aria-label="증빙 크게 보기"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imageUrl} alt="집주인 동의 증빙" className="h-full w-full object-cover" />
          </button>
          <div className="text-xs text-slate-600">
            <p className="font-semibold text-green-700"><CircleCheck className="mr-1 inline-block h-4 w-4 align-[-3px]" aria-hidden />증빙이 올라와 있어요</p>
            {uploadedAt && (
              <p>
                {formatDateTime(uploadedAt)} · {uploaderName ?? "알 수 없음"}
              </p>
            )}
            <p className="text-slate-400">사진을 누르면 크게 볼 수 있어요.</p>
          </div>
        </div>
      ) : (
        <p className="rounded-xl bg-slate-50 p-3 text-center text-xs text-slate-500">아직 올라온 증빙이 없어요.</p>
      )}

      {canUpload && (
        <label className={`btn-outline w-full cursor-pointer ${uploading ? "pointer-events-none opacity-60" : ""}`}>
          {uploading ? "올리는 중…" : imageUrl ? <><RefreshCw className="h-4 w-4" aria-hidden />다른 사진으로 바꾸기</> : <><Upload className="h-4 w-4" aria-hidden />증빙 사진 올리기</>}
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            disabled={uploading}
            onChange={(e) => {
              upload(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
      )}
      {error && <p className="text-xs font-semibold text-red-600"><TriangleAlert className="mr-1 inline-block h-4 w-4 align-[-3px]" aria-hidden />{error}</p>}

      {zoom && imageUrl && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setZoom(false)}
          className="fixed inset-0 z-[1200] flex items-center justify-center bg-black/80 p-4"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={imageUrl} alt="집주인 동의 증빙 (크게 보기)" className="max-h-full max-w-full rounded-lg" />
          <button
            type="button"
            onClick={() => setZoom(false)}
            className="absolute right-4 top-4 rounded-full bg-white/90 px-3 py-1 text-sm font-bold"
          >
            <X className="mr-1 inline-block h-4 w-4 align-[-3px]" aria-hidden />닫기
          </button>
        </div>
      )}
    </section>
  );
}
