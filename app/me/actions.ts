"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const MAX_DOC_BYTES = 10 * 1024 * 1024;

export async function submitVerification(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const listingId = String(formData.get("listingId") ?? "");
  const back: (msg: string) => never = (msg) =>
    redirect(`/me/verify?listing=${listingId}&error=${encodeURIComponent(msg)}`);
  if (!user) redirect("/login?next=/me/verify");

  const contract = formData.get("contract");
  if (!(contract instanceof File) || contract.size === 0) back("임대차계약서 사진(또는 PDF)을 올려 주세요");
  const files = ["contract", "extra"]
    .map((k) => formData.get(k))
    .filter((f): f is File => f instanceof File && f.size > 0);
  for (const f of files) {
    if (!(f.type.startsWith("image/") || f.type === "application/pdf")) back("이미지 또는 PDF 파일만 올릴 수 있어요");
    if (f.size > MAX_DOC_BYTES) back("파일 하나는 10MB 이하여야 해요");
  }

  // 계약서·추가 서류를 동시에 업로드
  const uploads = await Promise.all(
    files.map(async (f) => {
      const ext = f.type === "application/pdf" ? "pdf" : (f.name.split(".").pop() ?? "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
      const path = `${user.id}/${listingId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error } = await supabase.storage.from("verification-docs").upload(path, f, { contentType: f.type });
      return { path, error };
    }),
  );
  const failed = uploads.find((u) => u.error);
  if (failed) back(`업로드 실패: ${failed.error!.message}`);
  const paths = uploads.map((u) => u.path);

  const { error } = await supabase.rpc("submit_verification", { p_listing: listingId, p_paths: paths });
  if (error) back(error.message);

  revalidatePath("/me");
  redirect(`/me/verify?listing=${listingId}&done=1`);
}

export async function updateNickname(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/me");
  const nickname = String(formData.get("nickname") ?? "").trim().slice(0, 20);
  if (nickname) await supabase.from("profiles").update({ nickname }).eq("id", user.id);
  revalidatePath("/me");
}
