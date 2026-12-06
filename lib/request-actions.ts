"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { phoneDigits } from "@/lib/auth-schema";
import { sendKakaoToMe } from "@/lib/kakao";
import { sendMail } from "@/lib/mailer";
import { getCurrentMember, getMemberType } from "@/lib/member";
import { requestReceivedMail } from "@/lib/request-mail";
import { directPostingSchema, requestSchema } from "@/lib/request-schema";
import { SITE_URL } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";

/*
 * 강사섭외 의뢰 보내기. 로그인한 회원만 보낼 수 있다 (데이터베이스도 회원만 받는다:
 * supabase/instructor-requests-change-2.sql). 보낸 의뢰는 관리자 화면(/admin/requests)에서만 본다.
 * 저장이 끝나면 운영자 카톡으로 알림을 보내고 (lib/kakao.ts), 담당자에게 감사·접수 안내 메일을 보낸다
 * (lib/request-mail.ts — 활용설명서·내 의뢰 바로가기 포함, 메일 열쇠가 없으면 보내지 않음). 알림·메일이 실패해도 의뢰는 그대로 저장된다.
 */
export async function sendRequest(input: unknown): Promise<{ ok: true } | { error: string }> {
  const parsed = requestSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const v = parsed.data;

  if (!(await getCurrentMember())) {
    return { error: "로그인이 풀렸습니다. 다시 로그인한 뒤 보내 주세요." };
  }
  if ((await getMemberType()) === "강사") {
    return { error: "기관 담당자 회원만 의뢰를 보낼 수 있어요." };
  }

  // 숨은 칸이 채워져 있으면 사람이 아니라 자동 프로그램이다. 저장하지 않고 성공한 척한다.
  if (v.website) return { ok: true };

  const blankToNull = (value: string) => (value === "" ? null : value);

  const supabase = await createClient();
  const { error } = await supabase.from("instructor_requests").insert({
    org_name: v.orgName,
    org_type: v.orgType,
    region: v.region,
    contact_name: v.contactName,
    contact_phone: phoneDigits(v.contactPhone),
    contact_email: v.contactEmail,
    subject: v.subject,
    schedule: v.schedule,
    target: blankToNull(v.target),
    headcount: v.headcount === "" ? null : Number(v.headcount),
    budget: blankToNull(v.budget),
    message: blankToNull(v.message),
  });

  if (error) {
    console.error("[request] 강사섭외 의뢰 저장 실패", error.code, error.message);
    return { error: "의뢰를 보내지 못했습니다. 잠시 뒤에 다시 시도해 주세요." };
  }

  // 응답을 먼저 보내고 난 뒤에 담당자 안내 메일과 카톡 알림을 보낸다 (의뢰 보내기 화면이 기다리지 않게)
  after(async () => {
    const mail = requestReceivedMail({ contactName: v.contactName, orgName: v.orgName, subject: v.subject, schedule: v.schedule });
    const result = await sendMail({ to: v.contactEmail, ...mail });
    if (result === "failed") console.error("[request] 의뢰 접수 안내 메일 실패");
  });
  after(async () => {
    const text = [
      `[강사잇다] 새 강사섭외 의뢰`,
      `기관: ${v.orgName} (${v.orgType} · ${v.region})`,
      `분야: ${v.subject}`,
      `일정: ${v.schedule}`,
      `담당자: ${v.contactName} ${v.contactPhone}`,
    ].join("\n");
    await sendKakaoToMe(text, `${SITE_URL}/admin/requests`);
  });
  return { ok: true };
}

/**
 * 기관 '직접 구인': 의뢰 없이 바로 모집 공고 올리기. 데이터베이스 함수(create_direct_posting, supabase/direct-posting.sql)가
 * 기관 담당자 회원인지 확인하고 의뢰 한 줄(종류 '직접') + 모집 공고('검토 중')를 한 번에 만든다.
 * 운영자가 승인하면 채용정보에 올라가고, 강사는 강사잇다에서 지원한다. 지원자는 '내 의뢰'에서 본다.
 * 성공하면 그 의뢰 화면으로 간다. 운영자 카톡으로 검토 요청 알림 (실패해도 저장에는 영향 없음).
 */
export async function createDirectPosting(input: unknown): Promise<{ error: string } | undefined> {
  const parsed = directPostingSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const v = parsed.data;

  if (!(await getCurrentMember())) return { error: "로그인이 풀렸습니다. 다시 로그인한 뒤 올려 주세요." };
  if ((await getMemberType()) === "강사") return { error: "기관 담당자 회원만 모집 공고를 올릴 수 있어요." };
  if (v.website) return { error: "다시 시도해 주세요." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_direct_posting", {
    p_org_name: v.orgName,
    p_org_type: v.orgType,
    p_region: v.region,
    p_contact_name: v.contactName,
    p_contact_phone: phoneDigits(v.contactPhone),
    p_contact_email: v.contactEmail,
    p_subject: v.subject,
    p_schedule: v.schedule,
    p_target: v.target || null,
    p_headcount: v.headcount === "" ? null : Number(v.headcount),
    p_budget: v.budget || null,
    p_title: v.title,
    p_deadline: v.deadline,
    p_description: v.description,
    p_qualifications: v.qualifications || null,
    p_documents: v.documents || null,
  });
  if (error || data === null || data === undefined) {
    console.error("[request] 직접 구인 공고 저장 실패", error?.code, error?.message);
    if (error?.code === "22023" || error?.code === "42501") return { error: error.message };
    return { error: "공고를 올리지 못했어요. 잠시 뒤에 다시 시도해 주세요." };
  }

  const id = String(data);
  after(async () => {
    const text = [
      `[강사잇다] 기관이 직접 모집 공고를 냈어요 (검토 요청)`,
      `기관: ${v.orgName} (${v.orgType} · ${v.region})`,
      `제목: ${v.title}`,
      `마감: ${v.deadline}`,
      `담당자: ${v.contactName} ${v.contactPhone}`,
    ].join("\n");
    await sendKakaoToMe(text, `${SITE_URL}/admin/requests/${id}`, "공고 검토하기");
  });

  revalidatePath("/account/requests");
  revalidatePath("/admin/requests");
  redirect(`/account/requests/${id}?done=posting`);
}
