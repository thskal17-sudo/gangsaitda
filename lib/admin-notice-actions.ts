"use server";

import { revalidatePath } from "next/cache";
import { getAdminStatus } from "@/lib/admin";
import { isNoticeId, noticeSchema } from "@/lib/notice-schema";
import { createClient } from "@/lib/supabase/server";

/*
 * 관리자 · 공지사항 쓰기·고치기·지우기. 데이터베이스 규칙이 관리자인지 한 번 더 확인한다 (supabase/notices.sql).
 */

type Fail = { error: string };
const NOT_ADMIN: Fail = { error: "관리자만 할 수 있어요. 다시 로그인해 주세요." };
const RETRY: Fail = { error: "다시 시도해 주세요." };

/** 공지사항 화면·홈 화면(최근 공지 한 줄)·관리자 화면에 바로 반영 */
function refresh(id?: string) {
  revalidatePath("/");
  revalidatePath("/notices");
  if (id) revalidatePath(`/notices/${id}`);
  revalidatePath("/admin/notices");
}

/** 새 공지 올리기 */
export async function createNotice(input: unknown): Promise<{ id: string } | Fail> {
  if ((await getAdminStatus()) !== "admin") return NOT_ADMIN;
  const parsed = noticeSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { data, error } = await supabase.from("notices").insert(parsed.data).select("id").single();
  if (error || !data) {
    console.error("[admin] 공지 올리기 실패", error?.message);
    return { error: "올리지 못했어요. 잠시 뒤에 다시 시도해 주세요." };
  }
  const id = String(data.id);
  refresh(id);
  return { id };
}

/** 공지 고치기 (올린 날짜는 그대로, 고친 날짜만 바뀐다) */
export async function updateNotice(id: unknown, input: unknown): Promise<{ id: string } | Fail> {
  if ((await getAdminStatus()) !== "admin") return NOT_ADMIN;
  if (!isNoticeId(id)) return RETRY;
  const parsed = noticeSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("notices")
    .update({ ...parsed.data, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("id");
  if (error || !data?.length) {
    console.error("[admin] 공지 고치기 실패", error?.message ?? "바뀐 줄 없음");
    return { error: "저장하지 못했어요. 잠시 뒤에 다시 시도해 주세요." };
  }
  refresh(id);
  return { id };
}

/** 공지 지우기 (되돌릴 수 없다) */
export async function deleteNotice(id: unknown): Promise<{ ok: true } | Fail> {
  if ((await getAdminStatus()) !== "admin") return NOT_ADMIN;
  if (!isNoticeId(id)) return RETRY;

  const supabase = await createClient();
  const { data, error } = await supabase.from("notices").delete().eq("id", id).select("id");
  if (error || !data?.length) {
    console.error("[admin] 공지 지우기 실패", error?.message ?? "지운 줄 없음");
    return { error: "지우지 못했어요. 잠시 뒤에 다시 시도해 주세요." };
  }
  refresh(id);
  return { ok: true };
}
