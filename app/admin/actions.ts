"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function reviewVerification(formData: FormData) {
  const supabase = await createClient();
  const approve = formData.get("decision") === "approve";
  const { error } = await supabase.rpc("review_verification", {
    p_id: String(formData.get("id")),
    p_approve: approve,
    p_reason: String(formData.get("reason") ?? "").trim() || null,
  });
  revalidatePath("/admin");
  revalidatePath("/");
  if (error) redirect(`/admin?error=${encodeURIComponent(error.message)}`);
}

export async function setListingHidden(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_listing_hidden", {
    p_listing: String(formData.get("listingId")),
    p_hidden: formData.get("hidden") === "1",
  });
  revalidatePath("/admin");
  revalidatePath("/");
  if (error) redirect(`/admin?error=${encodeURIComponent(error.message)}`);
}
