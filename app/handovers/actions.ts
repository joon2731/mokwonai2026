"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { HandoverStatus } from "@/lib/handover";

function safePath(v: FormDataEntryValue | null, fallback: string) {
  const s = typeof v === "string" ? v : "";
  return s.startsWith("/") && !s.startsWith("//") ? s : fallback;
}

export async function requestHandover(formData: FormData) {
  const supabase = await createClient();
  const listingId = String(formData.get("listingId"));
  const from = safePath(formData.get("from"), `/listings/${listingId}`);
  const { data, error } = await supabase.rpc("request_handover", { p_listing: listingId });
  if (error) redirect(`${from}?error=${encodeURIComponent(error.message)}`);
  redirect(`/handovers/${data}`);
}

export async function advanceHandover(formData: FormData) {
  const supabase = await createClient();
  const id = String(formData.get("id"));
  const to = String(formData.get("to")) as HandoverStatus;
  const note = String(formData.get("note") ?? "").trim() || null;
  const moveIn = String(formData.get("move_in_date") ?? "") || null;

  const { error } = await supabase.rpc("advance_handover", {
    p_id: id,
    p_to: to,
    p_note: note,
    p_move_in_date: moveIn,
  });
  revalidatePath(`/handovers/${id}`);
  revalidatePath("/handovers");
  revalidatePath("/");
  if (error) redirect(`/handovers/${id}?error=${encodeURIComponent(error.message)}`);
  redirect(`/handovers/${id}`);
}

export async function toggleChecklist(formData: FormData) {
  const supabase = await createClient();
  const id = String(formData.get("handoverId"));
  const { error } = await supabase.rpc("toggle_checklist", {
    p_item: String(formData.get("itemId")),
    p_checked: formData.get("checked") === "1",
  });
  revalidatePath(`/handovers/${id}`);
  if (error) redirect(`/handovers/${id}?error=${encodeURIComponent(error.message)}`);
}
