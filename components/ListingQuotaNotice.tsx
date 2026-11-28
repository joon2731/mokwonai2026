import { Building2 } from "lucide-react";
import Link from "next/link";
import { MAX_ACTIVE_LISTINGS_MESSAGE } from "@/lib/types";

/** 활성 매물 한도(2개)를 다 쓴 사용자에게 보여주는 안내 */
export default function ListingQuotaNotice({ used, max }: { used: number; max: number }) {
  return (
    <section className="card space-y-3 border-2 border-amber-300">
      <p className="flex gap-1 text-amber-500"><Building2 className="h-8 w-8" aria-hidden /><Building2 className="h-8 w-8" aria-hidden /></p>
      <p className="font-bold">
        더 이상 매물을 등록할 수 없어요{" "}
        <span className="whitespace-nowrap">
          (활성 매물 {used} / {max}개)
        </span>
      </p>
      <p className="text-sm leading-relaxed text-slate-700">{MAX_ACTIVE_LISTINGS_MESSAGE}</p>
      <p className="rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
        방바통은 중개업자가 아닌 <b>실제로 사는 사람</b>끼리 직접 거래하는 곳이에요. 그래서 지금 사는 방과 이사 갈
        방까지, 한 사람당 2개까지만 동시에 올릴 수 있어요. 교대가 끝나 거래가 완료되거나, 아직 공개 전인 매물을
        삭제하면 다시 등록할 수 있어요.
      </p>
      <Link href="/me" className="btn-outline w-full">
        내 매물 관리하기
      </Link>
    </section>
  );
}
