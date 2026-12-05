"use client";

import { useFormStatus } from "react-dom";
import { deleteMemberByAdmin } from "@/lib/admin-member-actions";

/**
 * 회원 목록의 '탈퇴' 버튼. 이름·이메일을 보여 주며 한 번 더 묻고, 확인하면 계정과 올린 파일을 지운다 (되돌릴 수 없음).
 */
export default function MemberDeleteButton({ id, name, email }: { id: string; name: string; email: string }) {
  return (
    <form
      action={deleteMemberByAdmin.bind(null, id)}
      onSubmit={(e) => {
        const ok = window.confirm(
          `${name} 님(${email})을 탈퇴시킬까요?\n\n회원 정보·강사 프로필·관심 공고·지원 기록과 올린 파일이 모두 지워지고, 되돌릴 수 없어요.`,
        );
        if (!ok) e.preventDefault();
      }}
    >
      <Submit />
    </form>
  );
}

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="flex h-8 items-center rounded-control px-2.5 text-[13px] font-semibold text-muted transition-colors hover:bg-warn/8 hover:text-warn disabled:cursor-wait disabled:opacity-60"
    >
      {pending ? "지우는 중…" : "탈퇴"}
    </button>
  );
}
