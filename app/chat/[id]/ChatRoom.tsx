"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { formatDateTime } from "@/lib/format";
import QuickQuestions from "@/components/chat/QuickQuestions";

export interface Message {
  id: string;
  sender_id: string;
  body: string;
  read_at: string | null;
  created_at: string;
}

export default function ChatRoom({
  conversationId,
  me,
  initial,
}: {
  conversationId: string;
  me: string;
  initial: Message[];
}) {
  const supabase = useMemo(() => createClient(), []);
  const [messages, setMessages] = useState<Message[]>(initial);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // 실시간 구독: 새 메시지 + 읽음 표시 변경
  useEffect(() => {
    const channel = supabase
      .channel(`messages:${conversationId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "messages", filter: `conversation_id=eq.${conversationId}` },
        (payload) => {
          const m = payload.new as Message;
          if (!m?.id) return;
          setMessages((prev) => {
            const i = prev.findIndex((p) => p.id === m.id);
            if (i === -1) return [...prev, m];
            const copy = [...prev];
            copy[i] = m;
            return copy;
          });
          // 상대가 보낸 새 메시지는 바로 읽음 처리
          if (payload.eventType === "INSERT" && m.sender_id !== me) {
            supabase.from("messages").update({ read_at: new Date().toISOString() }).eq("id", m.id).then();
          }
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase, conversationId, me]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setError(null);
    const { data, error } = await supabase
      .from("messages")
      .insert({ conversation_id: conversationId, sender_id: me, body })
      .select("id, sender_id, body, read_at, created_at")
      .single();
    setSending(false);
    if (error) {
      setError("메시지를 보내지 못했어요. 다시 시도해 주세요.");
      return;
    }
    setText("");
    // 실시간 이벤트보다 먼저 화면에 표시 (중복은 id 로 걸러짐)
    setMessages((prev) => (prev.some((p) => p.id === data.id) ? prev : [...prev, data as Message]));
  }

  return (
    <>
      <div className="flex-1 space-y-2 overflow-y-auto bg-gray-50 p-3">
        {messages.length === 0 && (
          <p className="pt-10 text-center text-sm text-gray-400">
            첫 메시지를 보내 보세요 👋
            <br />
            <span className="text-xs">방 상태, 입주 가능일, 집주인 협의 여부 등을 물어보면 좋아요.</span>
          </p>
        )}
        {messages.map((m) => {
          const mine = m.sender_id === me;
          return (
            <div key={m.id} className={`flex items-end gap-1 ${mine ? "flex-row-reverse" : ""}`}>
              <p
                className={`max-w-[75%] whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-sm ${
                  mine ? "rounded-br-sm bg-brand-600 text-white" : "rounded-bl-sm bg-white shadow-sm"
                }`}
              >
                {m.body}
              </p>
              <span className="shrink-0 text-[10px] text-gray-400">
                {mine && m.read_at && <span className="block text-brand-600">읽음</span>}
                {formatDateTime(m.created_at)}
              </span>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>
      <QuickQuestions
        onPick={(q) => {
          setText(q);
          inputRef.current?.focus();
        }}
      />
      <form onSubmit={send} className="flex gap-2 bg-white p-2">
        <input
          ref={inputRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={2000}
          placeholder={error ?? "메시지 입력"}
          className={`input ${error ? "border-red-300" : ""}`}
        />
        <button disabled={sending || !text.trim()} className="btn-primary shrink-0">
          전송
        </button>
      </form>
    </>
  );
}
