"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { getAdminStatus } from "@/lib/admin";
import { getPosting, getRequest } from "@/lib/admin-requests";
import { type MailResult, sendMail } from "@/lib/mailer";
import { formatKoreanDate } from "@/lib/date";
import { approvedMail, draftReadyMail, rejectedMail } from "@/lib/posting-mail";
import { postingSchema } from "@/lib/posting-schema";
import { createClient } from "@/lib/supabase/server";
import { shareNewJobsOnThreads } from "@/lib/threads";

/*
 * 관리자 · 기관이 낸 강사 모집 공고 승인 / 반려. 데이터베이스 함수 admin_review_posting 이 관리자인지,
 * 기관 확인이 됐는지 한 번 더 확인한다 (supabase/request-postings.sql).
 * 승인하면 공고 표에 들어가 공고 목록에 바로 보인다 (Threads 를 연결했으면 거기에도 올린다). 끝나면 의뢰 상세 화면으로 돌아간다.
 * 승인·반려하면 의뢰서의 담당자 이메일로 안내 메일을 보낸다 (lib/posting-mail.ts). 결과는 &mail=sent|off|failed 로 화면에 알린다.
 */

const ID = /^\d{1,15}$/;

export async function reviewPosting(requestId: string, approve: boolean, formData: FormData): Promise<void> {
  if (!ID.test(requestId)) redirect("/admin/requests?failed=1");
  const page = `/admin/requests/${requestId}`;
  if ((await getAdminStatus()) !== "admin") redirect(`${page}?failed=review`);
  const note = String(formData.get("note") ?? "").trim().slice(0, 500);
  if (!approve && !note) redirect(`${page}?failed=note`);

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_review_posting", { p_request_id: Number(requestId), p_approve: approve, p_note: approve ? null : note });
  if (error) {
    console.error("[admin] 모집 공고 검토 실패", error.code, error.message);
    redirect(`${page}?failed=${error.code === "22023" ? "unverified" : "review"}`);
  }

  const mail = await notifyContact(requestId, approve, approve ? String(data ?? "") : note);

  revalidatePath(page);
  revalidatePath("/admin/requests");
  if (approve) {
    revalidatePath("/jobs");
    revalidatePath("/");
    revalidatePath("/admin/jobs");
    if (data) after(() => shareNewJobsOnThreads([data]));
  }
  redirect(`${page}?done=${approve ? `approved&job=${data ?? ""}` : "rejected"}&mail=${mail}`);
}

/** 담당자에게 승인·반려 안내 메일. 메일이 안 가도 승인·반려는 그대로 된 것으로 본다. */
async function notifyContact(requestId: string, approve: boolean, jobIdOrNote: string): Promise<MailResult> {
  try {
    const [request, posting] = await Promise.all([getRequest(requestId), getPosting(requestId)]);
    if (!request?.contactEmail || !posting) return "failed";
    const info = { contactName: request.contactName, orgName: request.orgName, title: posting.title, requestId };
    if (approve && !/^\d+$/.test(jobIdOrNote)) return "failed";
    const mail = approve ? approvedMail(info, jobIdOrNote) : rejectedMail(info, jobIdOrNote);
    return await sendMail({ to: request.contactEmail, ...mail });
  } catch (e) {
    console.error("[admin] 공고 안내 메일 준비 실패", e instanceof Error ? e.message : e);
    return "failed";
  }
}

/**
 * 의뢰: 운영자가 모집 공고를 쓰거나 고쳐서 기관에 확인 요청 (supabase/request-posting-draft.sql 의 admin_save_posting_draft).
 * 상태가 '기관 확인 중'이 되고, 담당자 이메일로 "모집 공고를 확인해 주세요" 메일을 보낸다.
 * 기관이 [이대로 올려 주세요]를 누르면 채용정보에 자동으로 올라간다.
 */
export async function saveDraftPosting(requestId: string, input: unknown): Promise<{ error: string } | undefined> {
  if (!ID.test(requestId)) return { error: "다시 시도해 주세요." };
  if ((await getAdminStatus()) !== "admin") return { error: "관리자만 할 수 있어요. 다시 로그인해 주세요." };
  const parsed = postingSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const v = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_save_posting_draft", {
    p_request_id: Number(requestId),
    p_title: v.title,
    p_deadline: v.deadline,
    p_description: v.description,
    p_qualifications: v.qualifications || null,
    p_documents: v.documents || null,
  });
  if (error) {
    console.error("[admin] 의뢰 공고 저장 실패", error.code, error.message);
    return { error: error.code === "22023" ? error.message : "저장하지 못했어요. 잠시 뒤에 다시 시도해 주세요." };
  }

  let mail: MailResult = "failed";
  try {
    const request = await getRequest(requestId);
    if (request?.contactEmail) {
      const m = draftReadyMail(
        { contactName: request.contactName, orgName: request.orgName, title: v.title, requestId },
        formatKoreanDate(v.deadline),
      );
      mail = await sendMail({ to: request.contactEmail, ...m });
    }
  } catch (e) {
    console.error("[admin] 공고 확인 요청 메일 준비 실패", e instanceof Error ? e.message : e);
  }

  const page = `/admin/requests/${requestId}`;
  revalidatePath(page);
  revalidatePath("/admin/requests");
  revalidatePath(`/account/requests/${requestId}`);
  redirect(`${page}?done=drafted&mail=${mail}`);
}
