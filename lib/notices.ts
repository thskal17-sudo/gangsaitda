import { seoulDateOf } from "@/lib/date";
import { isNoticeId } from "@/lib/notice-schema";
import { createClient } from "@/lib/supabase/server";

/*
 * 공지사항 읽기. 데이터는 Supabase notices 표 (supabase/notices.sql), 운영자가 관리자 화면 '공지사항'(/admin/notices)에서 쓴다.
 * 아직 SQL 을 실행하지 않았으면 목록은 null (화면에는 '아직 공지사항이 없어요'), 글 하나는 '없음'으로 본다.
 */

/** 목록 한 줄 */
export type NoticeSummary = {
  id: string;
  title: string;
  /** 올린 날 (한국 날짜 YYYY-MM-DD) */
  createdDate: string;
};

export type Notice = NoticeSummary & {
  body: string;
  /** 마지막으로 고친 날 (한국 날짜). 올린 날과 같으면 화면에 따로 적지 않는다 */
  updatedDate: string;
};

/** 목록 한 줄 + 본문 첫 줄 요약 (공지사항 목록 화면) */
export type NoticeListItem = NoticeSummary & {
  /** 본문에서 처음 나오는 글 한 줄 (빈 줄은 건너뜀). 본문이 비었으면 빈 문자열 */
  summary: string;
};

type Row = { id: number; title: string; body?: string; created_at: string; updated_at?: string };

function toSummary(row: Row): NoticeSummary {
  return { id: String(row.id), title: row.title, createdDate: seoulDateOf(row.created_at) };
}

/** 본문 첫 줄 (앞뒤 공백·연속 공백 정리, 너무 길면 120자에서 자름. 화면에서는 한 줄만 보이고 넘치면 … ) */
function summaryOf(body: string | undefined): string {
  const line = (body ?? "").split(/\r?\n/).map((l) => l.replace(/\s+/g, " ").trim()).find(Boolean) ?? "";
  return line.length > 120 ? `${line.slice(0, 120)}…` : line;
}

/** 공지 목록 (새 글이 위). 표가 없거나 읽지 못하면 null */
export async function getNotices(): Promise<NoticeListItem[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("notices")
    .select("id, title, body, created_at")
    .order("created_at", { ascending: false })
    .order("id", { ascending: false });
  if (error) {
    console.error("공지사항 목록을 불러오지 못했습니다:", error.message);
    return null;
  }
  return (data as Row[]).map((row) => ({ ...toSummary(row), summary: summaryOf(row.body) }));
}

/** 홈 화면 공지 칸에 보여 줄 공지 수 */
export const HOME_NOTICE_COUNT = 3;

/** 최근 공지 몇 개 (홈 화면 공지 칸, 새 글이 위). 없거나 읽지 못하면 빈 목록 */
export async function getRecentNotices(limit = HOME_NOTICE_COUNT): Promise<NoticeSummary[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("notices")
    .select("id, title, created_at")
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(limit);
  if (error) {
    console.error("최근 공지를 불러오지 못했습니다:", error.message);
    return [];
  }
  return (data as Row[]).map(toSummary);
}

/** 공지 하나. 번호가 틀렸거나 지워졌으면(또는 읽지 못하면) null */
export async function getNotice(id: string): Promise<Notice | null> {
  if (!isNoticeId(id)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.from("notices").select("id, title, body, created_at, updated_at").eq("id", id).maybeSingle();
  if (error) {
    console.error("공지를 불러오지 못했습니다:", error.message);
    return null;
  }
  if (!data) return null;
  const row = data as Required<Row>;
  return { ...toSummary(row), body: row.body, updatedDate: seoulDateOf(row.updated_at) };
}
