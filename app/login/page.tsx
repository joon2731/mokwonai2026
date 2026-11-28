import { KeyRound } from "lucide-react";
import LoginForm from "./LoginForm";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next, error } = await searchParams;
  return (
    <main className="space-y-4 p-6">
      <div className="pt-6 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-sm"><KeyRound className="h-7 w-7" strokeWidth={2.2} aria-hidden /></div>
        <h1 className="mt-2 text-2xl font-extrabold">방바통</h1>
        <p className="text-sm text-slate-500">로그인하고 방을 내놓거나 문의해 보세요</p>
      </div>
      {error && <p className="card text-sm text-red-600">로그인 처리 중 문제가 생겼어요. 다시 시도해 주세요.</p>}
      <LoginForm next={next ?? "/"} />
    </main>
  );
}
