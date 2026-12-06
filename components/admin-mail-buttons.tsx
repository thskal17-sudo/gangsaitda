"use client";

import { useFormStatus } from "react-dom";
import { clearMailKeyAction, saveMailKeyAction, sendTestMailAction } from "@/lib/admin-mail-actions";

/* 관리자 · 메일 설정 화면의 입력 칸·버튼 (app/admin/mail/page.tsx) */

/** Resend 열쇠 입력. 저장된 값은 다시 보여 주지 않는다 (새로 넣을 때만 입력). */
export function MailKeyForm({ hasKey }: { hasKey: boolean }) {
  return (
    <form action={saveMailKeyAction} className="mt-4 flex flex-col gap-3">
      <label className="flex flex-col gap-1.5">
        <span className="text-[14px] font-medium text-ink">Resend 열쇠 (API Key)</span>
        <input
          name="key"
          type="password"
          autoComplete="off"
          spellCheck={false}
          placeholder={hasKey ? "저장돼 있어요. 바꿀 때만 새 값을 넣어 주세요" : "re_ 로 시작하는 값"}
          required
          className="h-14 rounded-control bg-bg px-4 text-[16px] outline-none focus:ring-2 focus:ring-brand"
        />
      </label>
      <div>
        <Submit label="저장" pendingLabel="저장하는 중…" primary />
      </div>
    </form>
  );
}

export function MailTestButton() {
  return (
    <form action={sendTestMailAction}>
      <Submit label="시험 메일 보내기" pendingLabel="보내는 중…" primary />
    </form>
  );
}

export function MailKeyClearButton() {
  return (
    <form
      action={clearMailKeyAction}
      onSubmit={(e) => {
        if (!window.confirm("저장한 열쇠를 지울까요? 지우면 안내 메일이 가지 않아요.")) e.preventDefault();
      }}
    >
      <Submit label="열쇠 지우기" pendingLabel="지우는 중…" />
    </form>
  );
}

function Submit({ label, pendingLabel, primary }: { label: string; pendingLabel: string; primary?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={`flex h-11 items-center rounded-control px-4 text-[15px] font-semibold transition-colors disabled:cursor-wait disabled:opacity-60 ${
        primary ? "bg-brand text-white hover:bg-brand/90" : "bg-bg text-muted hover:bg-line hover:text-ink"
      }`}
    >
      {pending ? pendingLabel : label}
    </button>
  );
}
