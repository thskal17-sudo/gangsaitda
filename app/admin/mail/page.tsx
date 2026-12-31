import type { Metadata } from "next";
import { connection } from "next/server";
import { MailKeyClearButton, MailKeyForm, MailTestButton } from "@/components/admin-mail-buttons";
import AdminShell, { NotAdminCard } from "@/components/admin-shell";
import { checkAdmin } from "@/lib/admin";
import { formatKoreanDate } from "@/lib/date";
import { mailKeyStatus } from "@/lib/mailer";
import { OPERATOR } from "@/lib/site";

export const metadata: Metadata = { title: "메일 설정", robots: { index: false, follow: false } };

const FAILED: Record<string, string> = {
  admin: "관리자만 할 수 있어요. 다시 로그인해 주세요.",
  format: "열쇠 모양이 아니에요. Resend 에서 복사한 re_ 로 시작하는 값을 그대로 붙여넣어 주세요.",
  save: "저장하지 못했어요. 아래 '처음 한 번' 안내의 SQL 을 실행했는지 확인해 주세요.",
};

const TEST: Record<string, { text: string; ok: boolean }> = {
  sent: { text: `시험 메일을 보냈어요. ${OPERATOR.email} 메일함(스팸함 포함)을 확인해 주세요.`, ok: true },
  off: { text: "열쇠가 없어 보내지 못했어요. 먼저 열쇠를 저장해 주세요.", ok: false },
  failed: { text: "보내지 못했어요. 열쇠가 맞는지(Resend 에서 지우지 않았는지) 확인하고 새 열쇠로 다시 저장해 주세요.", ok: false },
};

/**
 * 관리자 · 메일 설정. 기관 모집 공고 승인·반려 안내 메일(lib/posting-mail.ts)을 보내는 Resend 열쇠를 넣는다.
 * Vercel 환경 변수 RESEND_API_KEY 대신 쓰는 길. 열쇠는 사이트 서버만 읽는 표에 보관하고 화면에 다시 보여 주지 않는다.
 */
export default async function AdminMailPage({ searchParams }: PageProps<"/admin/mail">) {
  await connection();
  if (!(await checkAdmin("/admin/mail"))) return <NotAdminCard />;

  const [status, sp] = await Promise.all([mailKeyStatus(), searchParams]);
  const failed = typeof sp.failed === "string" ? FAILED[sp.failed] : undefined;
  const test = typeof sp.test === "string" ? TEST[sp.test] : undefined;

  return (
    <AdminShell active="mail">
      <h1 className="text-[26px] font-bold leading-snug tracking-tight md:text-[30px]">메일 설정</h1>
      <p className="mt-1 text-sm text-muted">
        기관 모집 공고를 승인·반려하면 담당자에게 안내 메일이 자동으로 가요. 그 메일을 보내는 Resend 열쇠를 여기에 넣어요.
      </p>

      {failed && (
        <p role="alert" className="mt-4 rounded-card bg-warn/8 px-5 py-4 text-[15px] font-semibold text-warn">
          {failed}
        </p>
      )}
      {(sp.saved === "1" || sp.cleared === "1") && (
        <p role="status" className="mt-4 rounded-card bg-ok/10 px-5 py-4 text-[15px] font-semibold text-ok">
          {sp.saved === "1" ? "열쇠를 저장했어요. 아래 [시험 메일 보내기]로 잘 되는지 확인해 보세요." : "열쇠를 지웠어요. 이제 안내 메일은 보내지 않아요."}
        </p>
      )}
      {test && (
        <p
          role="status"
          className={`mt-4 rounded-card px-5 py-4 text-[15px] font-semibold ${test.ok ? "bg-ok/10 text-ok" : "bg-warn/8 text-warn"}`}
        >
          {test.text}
        </p>
      )}

      {/* 지금 상태 */}
      <section className="mt-5 rounded-card border border-line bg-white p-5 md:p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[18px] font-bold tracking-tight">지금 상태</h2>
          <span
            className={`rounded-badge px-3 py-1 text-[13px] font-semibold ${status.source ? "bg-ok/10 text-ok" : "bg-warn/10 text-warn"}`}
          >
            {status.source ? "메일 보내기 켜짐" : "메일 보내기 꺼짐"}
          </span>
        </div>
        <p className="mt-2 text-[15px] leading-relaxed text-ink">
          {status.source === "env"
            ? "Vercel 환경 변수(RESEND_API_KEY)에 들어 있는 열쇠를 쓰고 있어요. 여기서 바꿀 필요는 없어요."
            : status.source === "admin"
              ? `이 화면에서 저장한 열쇠를 쓰고 있어요${status.updatedDate ? ` (${formatKoreanDate(status.updatedDate)} 저장)` : ""}. 열쇠 값은 보안을 위해 다시 보여 주지 않아요.`
              : "아직 열쇠가 없어요. 지금은 공고를 승인·반려해도 안내 메일이 가지 않고, 화면에 '담당자에게 직접 알려 주세요'가 나와요."}
        </p>
        {status.source && (
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <MailTestButton />
            <span className="text-[13px] text-muted">{OPERATOR.email} 로 시험 메일 한 통을 보내요.</span>
          </div>
        )}
      </section>

      {/* 열쇠 넣기 */}
      {status.source !== "env" && (
        <section className="mt-4 rounded-card border border-line bg-white p-5 md:p-6">
          <h2 className="text-[18px] font-bold tracking-tight">{status.source === "admin" ? "열쇠 바꾸기" : "열쇠 넣기"}</h2>
          {!status.canSave ? (
            <p className="mt-2 text-[15px] leading-relaxed text-warn">
              사이트 서버 열쇠(SUPABASE_SECRET_KEY)가 없어 여기에 저장할 수 없어요. 운영자에게 Vercel 설정을 확인해 달라고 해 주세요.
            </p>
          ) : !status.tableReady ? (
            <p className="mt-2 text-[15px] leading-relaxed text-ink">
              <b>처음 한 번:</b> Supabase 관리 화면 → SQL Editor 에{" "}
              <code className="rounded bg-bg px-1.5 py-0.5 text-[14px]">supabase/mail-settings.sql</code> 내용을 붙여넣고 Run 을 눌러 주세요.
              그다음 이 화면을 새로고침하면 열쇠를 넣는 칸이 생겨요.
            </p>
          ) : (
            <>
              <ol className="mt-2 list-decimal space-y-1 pl-5 text-[14px] leading-relaxed text-muted">
                <li>resend.com 로그인 → API Keys → Create API Key (Permission: Sending access, Domain: gangsaitda.com)</li>
                <li>나온 re_ 로 시작하는 값을 복사해 아래에 붙여넣고 저장</li>
              </ol>
              <MailKeyForm hasKey={status.source === "admin"} />
              {status.source === "admin" && (
                <div className="mt-4 border-t border-line pt-4">
                  <MailKeyClearButton />
                </div>
              )}
            </>
          )}
        </section>
      )}
    </AdminShell>
  );
}
