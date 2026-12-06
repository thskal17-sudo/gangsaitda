"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { getAdminStatus } from "@/lib/admin";
import { getPosting, getRequest } from "@/lib/admin-requests";
import { type MailResult, sendMail } from "@/lib/mailer";
import { approvedMail, rejectedMail } from "@/lib/posting-mail";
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
