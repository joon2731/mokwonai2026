import { SearchX } from "lucide-react";
import Link from "next/link";

export default function NotFound() {
  return (
    <main className="space-y-3 p-10 text-center">
      <SearchX className="mx-auto h-12 w-12 text-slate-300" aria-hidden />
      <p className="font-bold">찾을 수 없는 페이지예요</p>
      <p className="text-sm text-slate-500">삭제됐거나 볼 수 있는 권한이 없어요.</p>
      <Link href="/" className="btn-primary">
        홈으로
      </Link>
    </main>
  );
}
