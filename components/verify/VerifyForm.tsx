"use client";

import { TriangleAlert } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { submitVerification } from "@/app/me/actions";
import MaskingImageInput, { type MaskingImageInputHandle } from "./MaskingImageInput";

/** 실거주 인증 서류 제출 폼: 브라우저에서 마스킹한 결과물만 서버로 보낸다. */
export default function VerifyForm({ listingId, resubmit }: { listingId: string; resubmit: boolean }) {
  const contractRef = useRef<MaskingImageInputHandle>(null);
  const extraRef = useRef<MaskingImageInputHandle>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!contractRef.current?.hasFile()) {
      setError("임대차계약서를 올려 주세요.");
      return;
    }
    const contract = await contractRef.current.getFile();
    const extra = (await extraRef.current?.getFile()) ?? null;
    if (!contract) {
      setError("파일을 처리하지 못했어요. 다시 선택해 주세요.");
      return;
    }
    const fd = new FormData();
    fd.set("listingId", listingId);
    fd.set("contract", contract);
    if (extra) fd.set("extra", extra);
    startTransition(() => submitVerification(fd));
  }

  return (
    <form onSubmit={onSubmit} className="card space-y-4">
      <h2 className="font-bold">서류 올리기</h2>
      <MaskingImageInput ref={contractRef} label="임대차계약서" required />
      <MaskingImageInput ref={extraRef} label="주민등록초본 또는 공과금 고지서 (선택)" />
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-1" />
        <span>주민등록번호 뒷자리 등 민감한 정보를 가렸어요. (가릴 정보가 없으면 체크)</span>
      </label>
      {error && <p className="text-sm font-semibold text-red-600"><TriangleAlert className="mr-1 inline-block h-4 w-4 align-[-3px]" aria-hidden />{error}</p>}
      <button disabled={!confirmed || pending} className="btn-primary w-full">
        {pending ? "업로드 중…" : resubmit ? "서류 다시 제출하기" : "인증 신청하기"}
      </button>
    </form>
  );
}
