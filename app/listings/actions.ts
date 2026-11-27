"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { listingSchema } from "@/lib/validators/listing";
import { getListingQuota } from "@/lib/listingQuota";
import { MAX_ACTIVE_LISTINGS_MESSAGE } from "@/lib/types";

export type FormState = { error?: string };

const MAX_PHOTOS = 10;
const MAX_FILE_BYTES = 5 * 1024 * 1024;

function safeFileName(name: string) {
  const ext = name.includes(".") ? name.split(".").pop()!.toLowerCase().replace(/[^a-z0-9]/g, "") : "jpg";
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext || "jpg"}`;
}

/** 매물 등록(id 없음) / 수정(id 있음) */
export async function saveListing(_: FormState, formData: FormData): Promise<FormState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/listings/new");

  const parsed = listingSchema.safeParse({
    ...Object.fromEntries(formData),
    options: formData.getAll("options"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "입력값을 확인해 주세요" };
  const { address_detail, ...fields } = parsed.data;

  const photos = formData
    .getAll("photos")
    .filter((f): f is File => f instanceof File && f.size > 0);
  for (const f of photos) {
    if (!f.type.startsWith("image/")) return { error: "사진은 이미지 파일만 올릴 수 있어요" };
    if (f.size > MAX_FILE_BYTES) return { error: "사진 한 장은 5MB 이하여야 해요" };
  }

  const existingId = String(formData.get("id") ?? "");
  let listingId = existingId;
  let existingPhotoCount = 0;

  if (existingId) {
    const { error } = await supabase
      .from("listings")
      .update({ ...fields, updated_at: new Date().toISOString() })
      .eq("id", existingId)
      .eq("owner_id", user.id);
    if (error) return { error: `수정하지 못했어요: ${error.message}` };
    // 상세 주소 저장과 기존 사진 수 확인은 서로 독립이라 동시에 실행
    const [, { count }] = await Promise.all([
      supabase.from("listing_private").upsert({ listing_id: existingId, address_detail }),
      supabase.from("listing_photos").select("id", { count: "exact", head: true }).eq("listing_id", existingId),
    ]);
    existingPhotoCount = count ?? 0;
  } else {
    // 실거주자 보호 정책: 활성 매물 2개를 이미 쓰고 있으면 등록 거부 (DB 트리거도 한 번 더 막는다)
    const quota = await getListingQuota(supabase, user.id);
    if (quota.full) return { error: MAX_ACTIVE_LISTINGS_MESSAGE };

    const { data, error } = await supabase
      .from("listings")
      .insert({ ...fields, owner_id: user.id, status: "draft" })
      .select("id")
      .single();
    if (error || !data) return { error: `등록하지 못했어요: ${error?.message}` };
    listingId = data.id;
    await supabase.from("listing_private").insert({ listing_id: listingId, address_detail });
  }

  if (existingPhotoCount + photos.length > MAX_PHOTOS) {
    return { error: `사진은 최대 ${MAX_PHOTOS}장까지예요` };
  }

  // 사진은 한 장씩 기다리지 않고 동시에 올린 뒤, 성공한 것만 한 번에 기록한다 (순서는 고른 순서 그대로)
  const uploads = await Promise.all(
    photos.map(async (file, i) => {
      const path = `${user.id}/${listingId}/${safeFileName(file.name)}`;
      const { error } = await supabase.storage
        .from("listing-photos")
        .upload(path, file, { contentType: file.type, upsert: false });
      return { path, sort_order: existingPhotoCount + i, error };
    }),
  );
  const uploaded = uploads.filter((u) => !u.error);
  if (uploaded.length) {
    await supabase
      .from("listing_photos")
      .insert(uploaded.map((u) => ({ listing_id: listingId, storage_path: u.path, sort_order: u.sort_order })));
  }
  const failed = uploads.find((u) => u.error);
  if (failed) return { error: `사진 업로드 실패: ${failed.error!.message}` };

  revalidatePath("/");
  revalidatePath(`/listings/${listingId}`);
  // 새 매물은 실거주 인증 단계로
  redirect(existingId ? `/listings/${listingId}` : `/me/verify?listing=${listingId}`);
}

export async function deletePhoto(formData: FormData) {
  const supabase = await createClient();
  const photoId = String(formData.get("photoId"));
  const listingId = String(formData.get("listingId"));
  const { data: photo } = await supabase
    .from("listing_photos")
    .select("storage_path")
    .eq("id", photoId)
    .single();
  if (photo) {
    // 시드 데이터의 외부 샘플 이미지(URL)는 저장소 파일이 아니므로 지우지 않는다
    if (!/^https?:\/\//.test(photo.storage_path)) {
      await supabase.storage.from("listing-photos").remove([photo.storage_path]);
    }
    await supabase.from("listing_photos").delete().eq("id", photoId);
  }
  revalidatePath(`/listings/${listingId}/edit`);
}

export async function toggleFavorite(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const listingId = String(formData.get("listingId"));
  if (!user) redirect(`/login?next=/listings/${listingId}`);

  if (formData.get("favorited") === "1") {
    await supabase.from("favorites").delete().eq("user_id", user.id).eq("listing_id", listingId);
  } else {
    await supabase.from("favorites").insert({ user_id: user.id, listing_id: listingId });
  }
  revalidatePath(`/listings/${listingId}`);
  revalidatePath("/favorites");
}

export async function startConversation(formData: FormData) {
  const supabase = await createClient();
  const listingId = String(formData.get("listingId"));
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=/listings/${listingId}`);

  const { data, error } = await supabase.rpc("start_conversation", { p_listing: listingId });
  if (error) redirect(`/listings/${listingId}?error=${encodeURIComponent(error.message)}`);
  redirect(`/chat/${data}`);
}

export async function deleteListing(formData: FormData) {
  const supabase = await createClient();
  const listingId = String(formData.get("listingId"));
  const { error } = await supabase.from("listings").delete().eq("id", listingId);
  if (error) redirect(`/listings/${listingId}?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/me");
  redirect("/me");
}
