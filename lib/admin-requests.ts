import { seoulDateOf } from "@/lib/date";
import { type MatchStatus, isMatchStatus } from "@/lib/match-status";
import type { RequestStatus } from "@/lib/request-status";
import { createClient } from "@/lib/supabase/server";

/*
 * 관리자 · 강사섭외 의뢰. 의뢰에는 담당자 연락처가 있어 관리자만 읽을 수 있다
 * (supabase/admin-requests.sql — 일반 회원이 읽으면 데이터베이스가 0줄을 준다).
 */

export type AdminRequest = {
  id: string;
  /** 받은 날 (한국 날짜) */
  receivedDate: string;
  status: RequestStatus;
  orgName: string;
  orgType: string;
  region: string;
  contactName: string;
  /** 숫자만. 예: "01012345678" */
  contactPhone: string;
  contactEmail: string;
  subject: string;
  schedule: string;
  target?: string;
  headcount?: number;
  budget?: string;
  message?: string;
  /** 운영자가 기관을 확인한 날 (한국 날짜). 확인 전이면 없음 */
  verifiedDate?: string;
  /** 담당자가 '다른 강사를 원해요'를 눌렀고, 아직 새 강사를 추천하지 않았다 */
  moreRequested: boolean;
  /** '다른 강사를 원해요'와 함께 남긴 한 줄 (새 추천 뒤에도 남는다) */
  moreNote?: string;
  /** 의뢰 = 강사잇다에 맡김 / 직접 = 기관이 모집 공고를 직접 올림 (supabase/direct-posting.sql) */
  kind: "의뢰" | "직접";
};

type Row = {
  id: number;
  created_at: string;
  status: RequestStatus;
  org_name: string;
  org_type: string;
  region: string;
  contact_name: string;
  contact_phone: string;
  contact_email: string;
  subject: string;
  schedule: string;
  target: string | null;
  headcount: number | null;
  budget: string | null;
  message: string | null;
  org_verified_at: string | null;
  more_requested_at: string | null;
  more_note: string | null;
  /** direct-posting.sql 실행 전에는 없음 */
  kind?: string | null;
};

// '*': kind 칸은 direct-posting.sql 을 실행해야 생기므로, 실행 전에도 오류 없이 읽히게 칸을 모두 읽는다.
const REQUEST_COLUMNS = "*";

function toRequest(row: Row): AdminRequest {
  return {
    kind: row.kind === "직접" ? "직접" : "의뢰",
    id: String(row.id),
    receivedDate: seoulDateOf(row.created_at),
    status: row.status,
    orgName: row.org_name,
    orgType: row.org_type,
    region: row.region,
    contactName: row.contact_name,
    contactPhone: row.contact_phone,
    contactEmail: row.contact_email,
    subject: row.subject,
    schedule: row.schedule,
    target: row.target?.trim() || undefined,
    headcount: row.headcount ?? undefined,
    budget: row.budget?.trim() || undefined,
    message: row.message?.trim() || undefined,
    verifiedDate: row.org_verified_at ? seoulDateOf(row.org_verified_at) : undefined,
    moreRequested: Boolean(row.more_requested_at),
    moreNote: row.more_note?.trim() || undefined,
  };
}

/** 모든 의뢰 — 최근에 받은 순 */
export async function getAllRequests(): Promise<AdminRequest[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("instructor_requests").select(REQUEST_COLUMNS).order("id", { ascending: false });
  if (error) throw new Error(`강사섭외 의뢰를 불러오지 못했습니다: ${error.message}`);
  return (data as Row[]).map(toRequest);
}

/** 의뢰 하나. 없거나 번호가 이상하면 null */
export async function getRequest(id: string): Promise<AdminRequest | null> {
  if (!/^\d{1,15}$/.test(id)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.from("instructor_requests").select(REQUEST_COLUMNS).eq("id", Number(id)).maybeSingle();
  if (error) throw new Error(`강사섭외 의뢰를 불러오지 못했습니다: ${error.message}`);
  return data ? toRequest(data as Row) : null;
}

/** 의뢰에 붙인 추천 강사 한 명 */
export type AdminMatch = {
  id: string;
  /** 추천한 강사: 가입 강사는 회원번호, 운영자 등록 강사는 등록번호 (lib/admin-profiles.ts 의 memberId 와 같은 값) */
  memberId: string;
  status: MatchStatus;
  /** 상태를 마지막으로 바꾼 날 (한국 날짜) */
  updatedDate: string;
  /** 기관 담당자가 '이 강사님으로 할게요'를 눌렀다 */
  chosen: boolean;
  /** 강의계획서 원래 이름 (운영자가 올렸거나 지원자가 올림). 없으면 없음 */
  planName?: string;
  /** 강사가 공고에서 직접 지원했다 */
  applied: boolean;
  applyMessage?: string;
  /** 지원하면서 올린 프로필 파일 이름 */
  applyProfileName?: string;
};

type MatchRow = {
  id: number;
  request_id: number;
  member_id: string | null;
  instructor_id: string | null;
  status: string;
  updated_at: string;
  org_chosen_at: string | null;
  plan_path: string | null;
  plan_name: string | null;
  applied_at: string | null;
  apply_message: string | null;
  apply_profile_path: string | null;
  apply_profile_name: string | null;
};

/** 의뢰 하나의 추천 강사 — 먼저 붙인 순 */
export async function getMatches(requestId: string): Promise<AdminMatch[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("request_matches")
    .select("id, request_id, member_id, instructor_id, status, updated_at, org_chosen_at, plan_path, plan_name, applied_at, apply_message, apply_profile_path, apply_profile_name")
    .eq("request_id", Number(requestId))
    .order("id");
  if (error) throw new Error(`추천 강사를 불러오지 못했습니다: ${error.message}`);
  return (data as MatchRow[]).map((m) => ({
    id: String(m.id),
    memberId: m.member_id ?? m.instructor_id ?? "",
    status: isMatchStatus(m.status) ? m.status : "추천",
    updatedDate: seoulDateOf(m.updated_at),
    chosen: Boolean(m.org_chosen_at),
    planName: m.plan_path ? m.plan_name || "강의계획서" : undefined,
    applied: m.applied_at !== null,
    applyMessage: m.apply_message?.trim() || undefined,
    applyProfileName: m.apply_profile_path ? m.apply_profile_name || "프로필 파일" : undefined,
  }));
}

/** 회원번호 → 이름 (프로필 없이 직접 지원한 강사의 이름을 보여 줄 때). 관리자만 회원 정보를 읽을 수 있다. */
export async function getMemberNames(ids: string[]): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  if (ids.length === 0) return map;
  const supabase = await createClient();
  const { data, error } = await supabase.from("members").select("id, name").in("id", ids);
  if (error) throw new Error(`회원 이름을 불러오지 못했습니다: ${error.message}`);
  for (const r of data as { id: string; name: string }[]) map.set(r.id, r.name);
  return map;
}

/** 의뢰 번호 → 추천·지원 강사 수 (목록 카드에 '3명 · 지원 1 · 확정 1'로 보여 준다) */
export async function getMatchCounts(): Promise<Map<string, { total: number; confirmed: number; chosen: number; applied: number }>> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("request_matches").select("request_id, status, org_chosen_at, applied_at");
  if (error) throw new Error(`추천 강사를 불러오지 못했습니다: ${error.message}`);
  const counts = new Map<string, { total: number; confirmed: number; chosen: number; applied: number }>();
  for (const m of data as Pick<MatchRow, "request_id" | "status" | "org_chosen_at" | "applied_at">[]) {
    const key = String(m.request_id);
    const c = counts.get(key) ?? { total: 0, confirmed: 0, chosen: 0, applied: 0 };
    c.total += 1;
    if (m.status === "확정") c.confirmed += 1;
    if (m.org_chosen_at) c.chosen += 1;
    if (m.applied_at) c.applied += 1;
    counts.set(key, c);
  }
  return counts;
}

/** "01012345678" → "010-1234-5678", "0511234567" → "051-123-4567" (보기 좋게만. 저장은 숫자만) */
export function formatPhone(digits: string): string {
  if (digits.startsWith("02")) return digits.replace(/^(02)(\d{3,4})(\d{4})$/, "$1-$2-$3");
  return digits.replace(/^(0\d{2})(\d{3,4})(\d{4})$/, "$1-$2-$3");
}

/**
 * 추천·지원 강사의 파일(강의계획서, 또는 지원하면서 올린 프로필 파일)을 잠깐(1분)만 열리는 주소로.
 * 내려받을 때 '강사이름_원래이름'. 관리자가 아니면 저장소가 내주지 않아 null.
 */
export async function getPlanFileUrl(requestId: string, matchId: string, kind: "plan" | "profile" = "plan"): Promise<string | null> {
  if (!/^\d{1,15}$/.test(requestId) || !/^\d{1,15}$/.test(matchId)) return null;
  const supabase = await createClient();
  const { data: row } = await supabase
    .from("request_matches")
    .select("plan_path, plan_name, apply_profile_path, apply_profile_name, member_id, instructor_id")
    .eq("id", Number(matchId))
    .eq("request_id", Number(requestId))
    .maybeSingle();
  const raw = row as {
    plan_path: string | null;
    plan_name: string | null;
    apply_profile_path: string | null;
    apply_profile_name: string | null;
    member_id: string | null;
    instructor_id: string | null;
  } | null;
  const r = raw && {
    plan_path: kind === "plan" ? raw.plan_path : raw.apply_profile_path,
    plan_name: kind === "plan" ? raw.plan_name : raw.apply_profile_name,
    member_id: raw.member_id,
    instructor_id: raw.instructor_id,
  };
  if (!r?.plan_path) return null;
  const { data: member } = r.member_id
    ? await supabase.from("members").select("name").eq("id", r.member_id).maybeSingle()
    : await supabase.from("admin_instructors").select("name").eq("id", r.instructor_id ?? "").maybeSingle();
  const { data, error } = await supabase.storage.from("request-files").createSignedUrl(r.plan_path, 60);
  if (error || !data) {
    console.error("[admin] 강의계획서 주소 만들기 실패", error?.message);
    return null;
  }
  const downloadName = `${(member as { name: string } | null)?.name ?? "강사"}_${r.plan_name ?? (kind === "plan" ? "강의계획서" : "프로필")}`;
  return `${data.signedUrl}&download=${encodeURIComponent(downloadName)}`;
}

/* ---- 기관이 낸 강사 모집 공고 (supabase/request-postings.sql) ---------------------------- */

/**
 * 검토 중·승인·반려: 기관이 쓴 공고 (운영자가 승인·반려)
 * 기관 확인 중·수정 요청: 의뢰의 공고를 운영자가 쓴 것 (기관이 [이대로 올려 주세요]·[고쳐 주세요], supabase/request-posting-draft.sql)
 */
export const ADMIN_POSTING_STATUSES = ["검토 중", "승인", "반려", "기관 확인 중", "수정 요청"] as const;
export type PostingStatus = (typeof ADMIN_POSTING_STATUSES)[number];
const toPostingStatus = (v: string): PostingStatus => ((ADMIN_POSTING_STATUSES as readonly string[]).includes(v) ? (v as PostingStatus) : "검토 중");

export type AdminPosting = {
  title: string;
  /** 지원 마감일 (한국 날짜) */
  deadline: string;
  description: string;
  qualifications?: string;
  documents?: string;
  status: PostingStatus;
  reviewNote?: string;
  /** 승인되어 올라간 공고 번호 */
  jobId?: string;
  submittedDate: string;
  reviewedDate?: string;
  /** 담당자가 모집을 마감했다 (공고는 숨겨짐) */
  closed: boolean;
  /** 누가 썼나: 기관(운영자 승인) / 운영자(기관 확인 뒤 자동 게시) */
  writtenBy: "기관" | "운영자";
};

type PostingRow = {
  request_id: number;
  title: string;
  deadline: string;
  description: string;
  qualifications: string | null;
  documents: string | null;
  status: string;
  review_note: string | null;
  job_id: number | null;
  submitted_at: string;
  reviewed_at: string | null;
  closed_at: string | null;
  /** request-posting-draft.sql 실행 전에는 없음 */
  written_by?: string | null;
};

// '*': written_by 칸은 request-posting-draft.sql 을 실행해야 생기므로, 실행 전에도 오류 없이 읽히게 칸을 모두 읽는다.
const POSTING_COLUMNS = "*";

function toPosting(row: PostingRow): AdminPosting {
  return {
    title: row.title,
    deadline: row.deadline,
    description: row.description,
    qualifications: row.qualifications?.trim() || undefined,
    documents: row.documents?.trim() || undefined,
    status: toPostingStatus(row.status),
    reviewNote: row.review_note?.trim() || undefined,
    jobId: row.job_id === null ? undefined : String(row.job_id),
    submittedDate: seoulDateOf(row.submitted_at),
    reviewedDate: row.reviewed_at ? seoulDateOf(row.reviewed_at) : undefined,
    closed: row.closed_at !== null,
    writtenBy: row.written_by === "운영자" ? "운영자" : "기관",
  };
}

/** 의뢰 하나의 모집 공고. 담당자가 아직 안 썼으면 null */
export async function getPosting(requestId: string): Promise<AdminPosting | null> {
  if (!/^\d{1,15}$/.test(requestId)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.from("request_postings").select(POSTING_COLUMNS).eq("request_id", Number(requestId)).maybeSingle();
  if (error) throw new Error(`모집 공고를 불러오지 못했습니다: ${error.message}`);
  return data ? toPosting(data as PostingRow) : null;
}

/** 의뢰 번호 → 모집 공고 상태 (목록 카드의 배지와 '검토 요청 N건') */
export async function getPostingStatuses(): Promise<Map<string, Pick<AdminPosting, "status" | "closed">>> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("request_postings").select("request_id, status, closed_at");
  if (error) throw new Error(`모집 공고를 불러오지 못했습니다: ${error.message}`);
  const map = new Map<string, Pick<AdminPosting, "status" | "closed">>();
  for (const r of data as Pick<PostingRow, "request_id" | "status" | "closed_at">[]) {
    map.set(String(r.request_id), {
      status: toPostingStatus(r.status),
      closed: r.closed_at !== null,
    });
  }
  return map;
}

/* ---- 강의 만족도 (supabase/request-feedback.sql, 관리자만 읽음) --------------------------------- */

export type AdminFeedback = { rating: number; comment?: string; /** 마지막으로 남긴 날 (한국 날짜) */ date: string };

/** 의뢰 번호 → 담당자가 남긴 만족도 */
export async function getFeedbacks(): Promise<Map<string, AdminFeedback>> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("request_feedback").select("request_id, rating, comment, updated_at");
  if (error) throw new Error(`만족도를 불러오지 못했습니다: ${error.message}`);
  const map = new Map<string, AdminFeedback>();
  for (const r of data as { request_id: number; rating: number; comment: string | null; updated_at: string }[]) {
    map.set(String(r.request_id), { rating: r.rating, comment: r.comment?.trim() || undefined, date: seoulDateOf(r.updated_at) });
  }
  return map;
}
