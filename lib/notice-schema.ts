import { z } from "zod";

/*
 * 공지사항 입력 규칙. 관리자 양식(화면)과 저장(서버)이 같이 쓴다.
 * 길이 제한은 데이터베이스(supabase/notices.sql)와 같다.
 */

export const NOTICE_TITLE_MAX = 100;
export const NOTICE_BODY_MAX = 5000;

export const noticeSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "제목을 적어 주세요.")
    .max(NOTICE_TITLE_MAX, `제목은 ${NOTICE_TITLE_MAX}자까지 적을 수 있어요.`),
  body: z
    .string()
    .trim()
    .min(1, "내용을 적어 주세요.")
    .max(NOTICE_BODY_MAX, `내용은 ${NOTICE_BODY_MAX}자까지 적을 수 있어요.`),
});

export type NoticeInput = z.infer<typeof noticeSchema>;

/*
 * 공지 사진 (공지 하나에 1장). 저장소 규칙(supabase/notice-image.sql)과 같다.
 */
export const NOTICE_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const NOTICE_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
const NOTICE_IMAGE_EXTENSION: Record<(typeof NOTICE_IMAGE_TYPES)[number], string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

/** 올릴 수 있는 사진이면 확장자, 아니면 null */
export function noticeImageExtension(type: string): string | null {
  return NOTICE_IMAGE_EXTENSION[type as (typeof NOTICE_IMAGE_TYPES)[number]] ?? null;
}

/** 서버가 만들어 준 사진 자리 이름 모양인지 (예: 1767000000000-ab12cd.png) */
export function isNoticeImagePath(path: unknown): path is string {
  return typeof path === "string" && /^\d{13}-[a-z0-9]{6}\.(jpg|png|webp)$/.test(path);
}

/** 주소에 들어온 공지 번호가 숫자인지 (아니면 데이터베이스에 묻지 않는다) */
export function isNoticeId(id: unknown): id is string {
  return typeof id === "string" && /^\d{1,15}$/.test(id);
}
