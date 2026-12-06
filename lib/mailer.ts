import { OPERATOR } from "@/lib/site";

/*
 * 사이트가 직접 보내는 안내 메일 (가입 인증번호·비밀번호 찾기 메일은 Supabase 가 따로 보낸다).
 * 메일은 Resend(https://resend.com, 가입 인증 메일과 같은 계정·같은 보내는 주소)로 보낸다.
 *
 * 준비: Resend → API Keys 에서 '보내기' 열쇠를 만들어 Vercel 환경 변수 RESEND_API_KEY 에 넣는다 (사이트 서버만 씀).
 *       열쇠가 없으면 메일은 보내지 않고 "off" 를 돌려준다 (사이트는 그대로 동작).
 * 답장은 운영자 이메일(lib/site.ts 의 OPERATOR.email)로 가게 한다.
 */

/** 보내는 사람. Resend 에 등록(인증)된 도메인 주소여야 한다. */
const FROM = process.env.MAIL_FROM || "강사잇다 <noreply@gangsaitda.com>";
/** Resend 메일 보내기 주소 (시험할 때만 RESEND_API_URL 로 바꾼다) */
const RESEND_URL = process.env.RESEND_API_URL || "https://api.resend.com/emails";

export type MailResult = "sent" | "off" | "failed";

export async function sendMail(mail: { to: string; subject: string; html: string; text: string }): Promise<MailResult> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.warn("[mail] RESEND_API_KEY 가 없어 메일을 보내지 않음:", mail.subject);
    return "off";
  }
  try {
    const res = await fetch(RESEND_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: FROM, to: [mail.to], reply_to: OPERATOR.email, subject: mail.subject, html: mail.html, text: mail.text }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      // 받는 사람 주소는 기록에 남기지 않는다 (개인정보)
      console.error("[mail] 보내기 실패", res.status, (await res.text().catch(() => "")).slice(0, 300));
      return "failed";
    }
    return "sent";
  } catch (e) {
    console.error("[mail] 보내기 실패", e instanceof Error ? e.message : e);
    return "failed";
  }
}

/** 메일 본문에 넣는 글자 (사용자가 쓴 글이 HTML 로 해석되지 않게) */
export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);
}
