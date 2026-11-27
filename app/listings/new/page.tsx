import Link from "next/link";
import ListingForm from "@/components/ListingForm";

export default function NewListingPage() {
  return (
    <main className="space-y-4 p-4">
      <header className="flex items-center gap-2">
        <Link href="/" className="text-xl">
          ←
        </Link>
        <h1 className="text-xl font-extrabold">방 내놓기</h1>
      </header>
      <p className="rounded-xl bg-brand-50 p-3 text-xs leading-relaxed text-brand-700">
        방바통은 중개 수수료 없이 실거주자끼리 직접 연결해요. 등록 후 <b>실거주 인증</b>(임대차계약서)을 마치면
        관리자 확인 뒤 매물이 공개돼요.
      </p>
      <ListingForm />
    </main>
  );
}
