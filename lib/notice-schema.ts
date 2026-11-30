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

/** 주소에 들어온 공지 번호가 숫자인지 (아니면 데이터베이스에 묻지 않는다) */
export function isNoticeId(id: unknown): id is string {
  return typeof id === "string" && /^\d{1,15}$/.test(id);
}
