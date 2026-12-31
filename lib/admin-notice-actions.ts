"use server";

import { revalidatePath } from "next/cache";
import { getAdminStatus } from "@/lib/admin";
import { isNoticeId, isNoticeImagePath, NOTICE_IMAGE_MAX_BYTES, noticeImageExtension, noticeSchema } from "@/lib/notice-schema";
import { NOTICE_BUCKET } from "@/lib/notices";
import { createClient } from "@/lib/supabase/server";

/*
 * 관리자 · 공지사항 쓰기·고치기·지우기. 데이터베이스 규칙이 관리자인지 한 번 더 확인한다 (supabase/notices.sql).
 * 사진(공지 하나에 1장)은 브라우저가 저장소에 바로 올린다 (supabase/notice-image.sql).
 * 순서: prepareNoticeImageUpload 로 '올릴 자리'를 받음 → 브라우저가 올림 → createNotice/updateNotice 로 저장.
 * 사진을 바꾸거나 빼거나 공지를 지우면 전 사진도 저장소에서 지운다.
 */

type Fail = { error: string };
const NOT_ADMIN: Fail = { error: "관리자만 할 수 있어요. 다시 로그인해 주세요." };
const RETRY: Fail = { error: "다시 시도해 주세요." };

/** 공지사항 화면·홈 화면(최근 공지 칸)·관리자 화면에 바로 반영 */
function refresh(id?: string) {
  revalidatePath("/");
  revalidatePath("/notices");
  if (id) revalidatePath(`/notices/${id}`);
  revalidatePath("/admin/notices");
}

const BAD_IMAGE: Fail = { error: "사진을 다시 올려 주세요." };

/** 사진 올릴 자리 (자리 이름: 시각-무작위.확장자) */
export async function prepareNoticeImageUpload(type: unknown, size: unknown): Promise<{ path: string; signedUrl: string } | Fail> {
  if ((await getAdminStatus()) !== "admin") return NOT_ADMIN;
  const ext = typeof type === "string" ? noticeImageExtension(type) : null;
  if (!ext) return { error: "jpg·png·webp 사진만 올릴 수 있어요." };
  if (typeof size !== "number" || size <= 0 || size > NOTICE_IMAGE_MAX_BYTES) return { error: "사진은 5MB 까지 올릴 수 있어요." };

  const random = Math.random().toString(36).slice(2, 8).padEnd(6, "0");
  const path = `${Date.now()}-${random}.${ext}`;
  const supabase = await createClient();
  const { data, error } = await supabase.storage.from(NOTICE_BUCKET).createSignedUploadUrl(path);
  if (error || !data) {
    console.error("[admin] 공지 사진 올릴 자리 만들기 실패", error?.message);
    return { error: "사진을 올릴 준비를 하지 못했어요. 공지 사진 SQL(notice-image.sql)을 실행했는지 확인해 주세요." };
  }
  return { path, signedUrl: data.signedUrl };
}

/** 지금 공지의 사진 (나중에 지우려고). 사진 칸이 아직 없거나 사진이 없으면 null */
async function currentImage(id: string): Promise<string | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("notices").select("image").eq("id", id).maybeSingle();
  if (error) return null;
  return (data?.image as string | null | undefined) ?? null;
}

/** 저장소의 사진을 지운다. 실패해도 공지 저장은 된 것으로 본다. */
async function removeStoredImage(image: string | null) {
  if (!image) return;
  const supabase = await createClient();
  const { error } = await supabase.storage.from(NOTICE_BUCKET).remove([image]);
  if (error) console.error("[admin] 전 공지 사진 지우기 실패", error.message);
}

/** 새 공지 올리기. image: 방금 올린 사진 자리 (없으면 사진 없는 공지) */
export async function createNotice(input: unknown, image?: unknown): Promise<{ id: string } | Fail> {
  if ((await getAdminStatus()) !== "admin") return NOT_ADMIN;
  const parsed = noticeSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (image !== undefined && !isNoticeImagePath(image)) return BAD_IMAGE;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("notices")
    .insert({ ...parsed.data, ...(image ? { image } : {}) })
    .select("id")
    .single();
  if (error || !data) {
    console.error("[admin] 공지 올리기 실패", error?.message);
    return { error: "올리지 못했어요. 잠시 뒤에 다시 시도해 주세요." };
  }
  const id = String(data.id);
  refresh(id);
  return { id };
}

/**
 * 공지 고치기 (올린 날짜는 그대로, 고친 날짜만 바뀐다).
 * image: 새로 올린 사진 자리, "remove" 면 사진 빼기, 없으면 사진은 그대로.
 */
export async function updateNotice(id: unknown, input: unknown, image?: unknown): Promise<{ id: string } | Fail> {
  if ((await getAdminStatus()) !== "admin") return NOT_ADMIN;
  if (!isNoticeId(id)) return RETRY;
  const parsed = noticeSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (image !== undefined && image !== "remove" && !isNoticeImagePath(image)) return BAD_IMAGE;

  const before = image === undefined ? null : await currentImage(id);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("notices")
    .update({
      ...parsed.data,
      ...(image === undefined ? {} : { image: image === "remove" ? null : image }),
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select("id");
  if (error || !data?.length) {
    console.error("[admin] 공지 고치기 실패", error?.message ?? "바뀐 줄 없음");
    return { error: "저장하지 못했어요. 잠시 뒤에 다시 시도해 주세요." };
  }
  if (before && before !== image) await removeStoredImage(before);
  refresh(id);
  return { id };
}

/** 공지 지우기 (되돌릴 수 없다) */
export async function deleteNotice(id: unknown): Promise<{ ok: true } | Fail> {
  if ((await getAdminStatus()) !== "admin") return NOT_ADMIN;
  if (!isNoticeId(id)) return RETRY;

  const before = await currentImage(id);
  const supabase = await createClient();
  const { data, error } = await supabase.from("notices").delete().eq("id", id).select("id");
  if (error || !data?.length) {
    console.error("[admin] 공지 지우기 실패", error?.message ?? "지운 줄 없음");
    return { error: "지우지 못했어요. 잠시 뒤에 다시 시도해 주세요." };
  }
  await removeStoredImage(before);
  refresh(id);
  return { ok: true };
}
