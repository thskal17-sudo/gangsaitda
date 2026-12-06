"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getAdminStatus } from "@/lib/admin";
import { escapeHtml, RESEND_KEY_PATTERN, clearMailKey, saveMailKey, sendMail } from "@/lib/mailer";
import { OPERATOR, SITE_URL } from "@/lib/site";

/*
 * 관리자 · 메일 설정 (/admin/mail). Resend 열쇠 저장·지우기와 시험 메일 보내기.
 * 열쇠는 사이트 서버만 읽는 표(mail_settings)에 넣고, 화면에는 다시 보여 주지 않는다.
 * 결과는 주소 끝(?saved=1, ?test=sent, ?failed=…)으로 화면에 알린다.
 */

const PAGE = "/admin/mail";

export async function saveMailKeyAction(formData: FormData): Promise<void> {
  if ((await getAdminStatus()) !== "admin") redirect(`${PAGE}?failed=admin`);
  const key = String(formData.get("key") ?? "").replace(/\s+/g, "");
  if (!RESEND_KEY_PATTERN.test(key)) redirect(`${PAGE}?failed=format`);
  try {
    await saveMailKey(key);
  } catch (e) {
    console.error("[mail] 열쇠 저장 실패", e instanceof Error ? e.message : e);
    redirect(`${PAGE}?failed=save`);
  }
  revalidatePath(PAGE);
  redirect(`${PAGE}?saved=1`);
}

export async function clearMailKeyAction(): Promise<void> {
  if ((await getAdminStatus()) !== "admin") redirect(`${PAGE}?failed=admin`);
  try {
    await clearMailKey();
  } catch (e) {
    console.error("[mail] 열쇠 지우기 실패", e instanceof Error ? e.message : e);
    redirect(`${PAGE}?failed=save`);
  }
  revalidatePath(PAGE);
  redirect(`${PAGE}?cleared=1`);
}

/** 시험 메일: 운영자 이메일(OPERATOR.email)로 한 통 보낸다 */
export async function sendTestMailAction(): Promise<void> {
  if ((await getAdminStatus()) !== "admin") redirect(`${PAGE}?failed=admin`);
  const result = await sendMail({
    to: OPERATOR.email,
    subject: "[강사잇다] 시험 메일 - 메일 보내기 설정이 잘 됐어요",
    html: `<div style="max-width:480px;margin:0 auto;padding:32px 24px;font-family:-apple-system,BlinkMacSystemFont,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;color:#191F28;word-break:keep-all">
  <h1 style="margin:0 0 12px;font-size:22px;font-weight:700">메일 보내기 설정이 잘 됐어요</h1>
  <p style="margin:0;font-size:15px;line-height:1.6;color:#6B7684">관리자 화면 '메일 설정'에서 보낸 시험 메일이에요. 이제 기관 모집 공고를 승인·반려하면 담당자에게 안내 메일이 자동으로 가요.<br><a href="${SITE_URL}" style="color:#173072">${escapeHtml(SITE_URL)}</a></p>
</div>`,
    text: "관리자 화면 '메일 설정'에서 보낸 시험 메일이에요. 이제 기관 모집 공고를 승인·반려하면 담당자에게 안내 메일이 자동으로 가요.",
  });
  redirect(`${PAGE}?test=${result}`);
}
