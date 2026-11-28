import { ChevronLeft, X } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import ListingForm from "@/components/ListingForm";
import { getSessionUser } from "@/lib/supabase/server";
import type { Listing } from "@/lib/types";
import { photoUrl } from "@/lib/format";
import { deletePhoto } from "../../actions";

export default async function EditListingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await getSessionUser();
  if (!user) redirect(`/login?next=/listings/${id}/edit`);

  const { data } = await supabase.from("listings").select("*").eq("id", id).single();
  if (!data) notFound();
  const listing = data as Listing;
  if (listing.owner_id !== user.id) redirect(`/listings/${id}`);

  const [{ data: priv }, { data: photos }] = await Promise.all([
    supabase.from("listing_private").select("address_detail").eq("listing_id", id).maybeSingle(),
    supabase.from("listing_photos").select("id, storage_path").eq("listing_id", id).order("sort_order"),
  ]);

  return (
    <main className="space-y-4 p-4">
      <header className="flex items-center gap-2">
        <Link href={`/listings/${id}`} className="text-xl">
          <ChevronLeft className="h-6 w-6" aria-hidden />
        </Link>
        <h1 className="text-xl font-extrabold">매물 수정</h1>
      </header>

      {photos && photos.length > 0 && (
        <section className="card space-y-2">
          <h2 className="font-bold">등록된 사진</h2>
          <div className="grid grid-cols-4 gap-2">
            {photos.map((p) => (
              <form key={p.id} action={deletePhoto} className="relative">
                <input type="hidden" name="photoId" value={p.id} />
                <input type="hidden" name="listingId" value={id} />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photoUrl(p.storage_path)} alt="" className="aspect-square rounded-lg object-cover" />
                <button className="absolute right-1 top-1 rounded-full bg-black/60 p-1 text-white" aria-label="사진 삭제"><X className="h-3.5 w-3.5" aria-hidden /></button>
              </form>
            ))}
          </div>
        </section>
      )}

      <ListingForm listing={listing} addressDetail={priv?.address_detail ?? ""} />
    </main>
  );
}
