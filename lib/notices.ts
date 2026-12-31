import { seoulDateOf } from "@/lib/date";
import { isNoticeId } from "@/lib/notice-schema";
import { supabaseEnvOrNull } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

/*
 * 공지사항 읽기. 데이터는 Supabase notices 표 (supabase/notices.sql), 운영자가 관리자 화면 '공지사항'(/admin/notices)에서 쓴다.
 * 아직 SQL 을 실행하지 않았으면 목록은 null (화면에는 '아직 공지사항이 없어요'), 글 하나는 '없음'으로 본다.
 * 사진은 notice-images 저장소 (supabase/notice-image.sql). 그 SQL 을 아직 실행하지 않았으면 사진 없이 보여 준다.
 */

export const NOTICE_BUCKET = "notice-images";

/** 공지 사진을 화면에 띄울 공개 주소. 사진이 없으면 undefined */
export function noticeImageUrl(image: string): string | undefined {
  if (!image) return undefined;
  const env = supabaseEnvOrNull();
  return env ? `${env.url}/storage/v1/object/public/${NOTICE_BUCKET}/${image}` : undefined;
}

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
  /** 저장소 안의 사진 파일 이름. 없으면 빈 글자 */
  image: string;
};

type Row = { id: number; title: string; body?: string; created_at: string; updated_at?: string; image?: string | null };

function toSummary(row: Row): NoticeSummary {
  return { id: String(row.id), title: row.title, createdDate: seoulDateOf(row.created_at) };
}

/** 공지 목록 (새 글이 위). 표가 없거나 읽지 못하면 null */
export async function getNotices(): Promise<NoticeSummary[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("notices")
    .select("id, title, created_at")
    .order("created_at", { ascending: false })
    .order("id", { ascending: false });
  if (error) {
    console.error("공지사항 목록을 불러오지 못했습니다:", error.message);
    return null;
  }
  return (data as Row[]).map(toSummary);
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
  const columns = "id, title, body, created_at, updated_at";
  let { data, error } = await supabase.from("notices").select(`${columns}, image`).eq("id", id).maybeSingle();
  if (error) {
    // 사진 칸(notice-image.sql)을 아직 만들지 않았으면 사진 없이 다시 읽는다
    ({ data, error } = await supabase.from("notices").select(columns).eq("id", id).maybeSingle());
  }
  if (error) {
    console.error("공지를 불러오지 못했습니다:", error.message);
    return null;
  }
  if (!data) return null;
  const row = data as Row & { body: string; updated_at: string };
  return { ...toSummary(row), body: row.body, updatedDate: seoulDateOf(row.updated_at), image: row.image ?? "" };
}
