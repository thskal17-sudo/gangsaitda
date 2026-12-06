import { seoulDateOf } from "@/lib/date";
import { OPERATOR } from "@/lib/site";
import { createServiceClient } from "@/lib/supabase/service";

/*
 * 사이트가 직접 보내는 안내 메일 (가입 인증번호·비밀번호 찾기 메일은 Supabase 가 따로 보낸다).
 * 메일은 Resend(https://resend.com, 가입 인증 메일과 같은 계정·같은 보내는 주소)로 보낸다.
 *
 * 준비: Resend → API Keys 에서 '보내기' 열쇠를 만들어 아래 둘 중 한 곳에 넣는다 (사이트 서버만 씀).
 *   ① Vercel 환경 변수 RESEND_API_KEY (있으면 이것을 먼저 쓴다)
 *   ② 관리자 화면 '메일 설정'(/admin/mail) → mail_settings 표 (supabase/mail-settings.sql, 사이트 서버 열쇠 SUPABASE_SECRET_KEY 로만 읽음)
 * 열쇠가 없으면 메일은 보내지 않고 "off" 를 돌려준다 (사이트는 그대로 동작).
 * 답장은 운영자 이메일(lib/site.ts 의 OPERATOR.email)로 가게 한다.
 */

/** 보내는 사람. Resend 에 등록(인증)된 도메인 주소여야 한다. */
const FROM = process.env.MAIL_FROM || "강사잇다 <noreply@gangsaitda.com>";
/** Resend 메일 보내기 주소 (시험할 때만 RESEND_API_URL 로 바꾼다) */
const RESEND_URL = process.env.RESEND_API_URL || "https://api.resend.com/emails";

export type MailResult = "sent" | "off" | "failed";

/** Resend 열쇠 모양: re_ 로 시작 */
export const RESEND_KEY_PATTERN = /^re_[A-Za-z0-9_]{10,200}$/;

type KeyInfo = { key: string; source: "env" | "admin"; updatedDate?: string };

/** 메일 열쇠. 환경 변수 → 관리자 화면에서 넣은 값 순. 없거나 읽지 못하면 null */
async function mailKey(): Promise<KeyInfo | null> {
  const env = process.env.RESEND_API_KEY?.trim();
  if (env) return { key: env, source: "env" };
  const service = createServiceClient();
  if (!service) return null;
  const { data, error } = await service.from("mail_settings").select("resend_api_key, updated_at").eq("id", 1).maybeSingle();
  if (error || !data) return null;
  const row = data as { resend_api_key: string; updated_at: string };
  return { key: row.resend_api_key, source: "admin", updatedDate: seoulDateOf(row.updated_at) };
}

/** 관리자 '메일 설정' 화면용: 열쇠가 어디 있는지 (열쇠 값은 돌려주지 않는다) */
export async function mailKeyStatus(): Promise<{ source: "env" | "admin" | null; updatedDate?: string; canSave: boolean; tableReady: boolean }> {
  const info = await mailKey();
  const service = createServiceClient();
  let tableReady = false;
  if (service) {
    const { error } = await service.from("mail_settings").select("id").limit(1);
    tableReady = !error;
  }
  return { source: info?.source ?? null, updatedDate: info?.updatedDate, canSave: service !== null, tableReady };
}

/** 관리자 화면에서 넣은 열쇠 저장 / 지우기 (값 확인은 부르는 쪽에서) */
export async function saveMailKey(key: string): Promise<void> {
  const service = createServiceClient();
  if (!service) throw new Error("SUPABASE_SECRET_KEY 가 없어요");
  const { error } = await service.from("mail_settings").upsert({ id: 1, resend_api_key: key, updated_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
}

export async function clearMailKey(): Promise<void> {
  const service = createServiceClient();
  if (!service) throw new Error("SUPABASE_SECRET_KEY 가 없어요");
  const { error } = await service.from("mail_settings").delete().eq("id", 1);
  if (error) throw new Error(error.message);
}

export async function sendMail(mail: { to: string; subject: string; html: string; text: string }): Promise<MailResult> {
  const key = (await mailKey().catch(() => null))?.key;
  if (!key) {
    console.warn("[mail] 메일 열쇠가 없어 보내지 않음 (관리자 → 메일 설정):", mail.subject);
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
