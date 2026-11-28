import { Heart } from "lucide-react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/supabase/server";
import type { Listing } from "@/lib/types";
import ListingCard from "@/components/ListingCard";

export default async function FavoritesPage() {
  const { supabase, user } = await getSessionUser();
  if (!user) redirect("/login?next=/favorites");

  const { data } = await supabase
    .from("favorites")
    .select("created_at, listing:listings(*, listing_photos(storage_path, sort_order))")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  // 숨김·비공개로 바뀐 매물은 RLS 때문에 null 로 온다
  const listings = (data ?? [])
    .map((f) => f.listing as unknown as Listing | null)
    .filter((l): l is Listing => !!l);

  return (
    <main className="space-y-4 p-4">
      <h1 className="text-xl font-extrabold">찜한 방</h1>
      {listings.length === 0 && (
        <div className="card space-y-2 py-8 text-center text-sm text-slate-500">
          <Heart className="mx-auto h-8 w-8 text-slate-300" aria-hidden />
          <p>아직 찜한 방이 없어요. 매물 상세에서 하트를 눌러 보세요.</p>
        </div>
      )}
      <div className="space-y-2">
        {listings.map((l) => (
          <ListingCard key={l.id} listing={l} />
        ))}
      </div>
    </main>
  );
}
