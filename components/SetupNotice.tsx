import { KeyRound } from "lucide-react";
export default function SetupNotice() {
  return (
    <main className="space-y-4 p-6">
      <h1 className="text-2xl font-extrabold"><span className="inline-flex items-center gap-1.5">방바통 <KeyRound className="h-6 w-6 text-blue-600" strokeWidth={2.4} aria-hidden /></span></h1>
      <div className="card space-y-3 text-sm leading-relaxed">
        <p className="font-bold text-red-600">Supabase 연결 정보가 아직 없어요.</p>
        <ol className="list-decimal space-y-1 pl-5">
          <li>supabase.com 에서 새 프로젝트를 만드세요.</li>
          <li>
            SQL Editor 에 <code>supabase/migrations/…_init.sql</code> 내용을 붙여넣고 Run 하세요.
          </li>
          <li>
            프로젝트 폴더의 <code>.env.example</code> 을 복사해 <code>.env.local</code> 을 만들고 URL과
            anon key 를 채우세요.
          </li>
          <li>개발 서버를 다시 시작하세요.</li>
        </ol>
        <p className="text-slate-500">자세한 방법은 README.md 를 보세요.</p>
      </div>
    </main>
  );
}
