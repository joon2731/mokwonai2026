"use client";

import { useFormStatus } from "react-dom";

/** 서버 액션 폼 제출 중에는 비활성화되는 버튼 */
export default function SubmitButton({
  children,
  className = "btn-primary",
  pendingText = "처리 중…",
  name,
  value,
}: {
  children: React.ReactNode;
  className?: string;
  pendingText?: string;
  name?: string;
  value?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={className} name={name} value={value}>
      {pending ? pendingText : children}
    </button>
  );
}
