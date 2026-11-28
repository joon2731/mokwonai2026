"use client";

import { useActionState, useState } from "react";
import { login, signup, type AuthState } from "./actions";

export default function LoginForm({ next }: { next: string }) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [loginState, loginAction, loginPending] = useActionState<AuthState, FormData>(login, {});
  const [signupState, signupAction, signupPending] = useActionState<AuthState, FormData>(signup, {});
  const state = mode === "login" ? loginState : signupState;
  const pending = loginPending || signupPending;

  return (
    <div className="card space-y-4">
      <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-sm font-bold">
        {(["login", "signup"] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            className={`rounded-lg py-2 ${mode === m ? "bg-white shadow-sm" : "text-slate-500"}`}
          >
            {m === "login" ? "로그인" : "회원가입"}
          </button>
        ))}
      </div>

      <form action={mode === "login" ? loginAction : signupAction} className="space-y-3">
        <input type="hidden" name="next" value={next} />
        {mode === "signup" && (
          <label className="block">
            <span className="label">닉네임</span>
            <input name="nickname" required maxLength={20} className="input" placeholder="예) 목원대 새내기" />
          </label>
        )}
        <label className="block">
          <span className="label">이메일</span>
          <input name="email" type="email" required className="input" autoComplete="email" />
        </label>
        <label className="block">
          <span className="label">비밀번호</span>
          <input
            name="password"
            type="password"
            required
            minLength={6}
            className="input"
            autoComplete={mode === "login" ? "current-password" : "new-password"}
          />
        </label>
        {state.error && <p className="text-sm text-red-600">{state.error}</p>}
        {state.message && <p className="text-sm text-green-700">{state.message}</p>}
        <button disabled={pending} className="btn-primary w-full">
          {pending ? "처리 중…" : mode === "login" ? "로그인" : "가입하기"}
        </button>
      </form>
      <p className="text-center text-xs text-slate-400">카카오 로그인은 다음 단계에서 추가될 예정이에요.</p>
    </div>
  );
}
