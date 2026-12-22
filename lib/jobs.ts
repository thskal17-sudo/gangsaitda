import { readAllPages } from "@/lib/supabase/pages";
import { createClient } from "@/lib/supabase/server";

/*
 * 공고 데이터. Supabase 의 표 두 개에서 읽는다 (supabase/jobs.sql).
 * - jobs: 제목. 비회원은 표를 직접 못 읽고, 데이터베이스 함수로 '번호·제목'만 받는다.
 * - job_details: 나머지 전부 (기관·지역·마감일·수업 일정·지원 방법 …). 회원만 읽을 수 있다.
 * 비회원 화면에서 가리는 게 아니라, 데이터베이스가 비회원에게 아예 내주지 않는다.
 */

/** 누구나 볼 수 있는 것: 번호와 제목 (+ 지역 탭용 권역. 구·군은 빼고 "부산"처럼 첫 단어만) */
export type JobTitle = {
  id: string;
  title: string;
  /** 권역 (lib/regions.ts). 목록 함수(open_job_titles)만 돌려주고, 제목 하나를 받는 곳에서는 없다. */
  regionGroup?: string;
};

/** 공고 하나의 번호·제목 + 지역(구·군까지, 예: "부산 해운대구"). 누구나 볼 수 있다 (검색 결과 제목의 지역 꼬리표, supabase/job-region-public.sql). */
export type JobTitleWithRegion = JobTitle & { region?: string };

/** 공고 요약. 회원에게 보여주는 목록 카드와 상세 화면 윗부분에 쓴다. */
export type Job = JobTitle & {
  organization: string;
  region: string;
  /** 마감일 (한국 날짜). 예: "2026-09-25" */
  deadline: string;
  /** 기관 담당자가 강사잇다에 직접 올린 공고 (운영자 승인). 지원은 강사잇다가 받는다 */
  fromRequest?: boolean;
};

/**
 * 공고 상세. 회원에게만 보여준다. 비어 있는 항목은 화면에 나오지 않는다.
 * 수업 일정처럼 공고마다 형식이 다른 항목은 운영자가 글로 자유롭게 적는다.
 */
export type JobDetail = Job & {
  /** 원문 공고 주소 */
  sourceUrl?: string;
  /** 수업 일정. 예: "매주 화·목 14:00~15:30 (10주)" */
  schedule: string;
  /** 수업 대상. 예: "초등 3~4학년 약 20명" */
  target?: string;
  /** 모집 인원 */
  headcount?: number;
  /** 상세 내용. 줄바꿈은 그대로 보여준다. */
  description: string;
  /** 지원 자격. 한 줄에 하나씩 적으면 목록으로 보여준다. */
  qualifications?: string;
  /** 제출 서류. 예: "이력서, 자격증 사본" */
  documents?: string;
  /** 지원 방법 (없으면 원문 공고에서 확인하도록 안내한다) */
  applyUrl?: string;
  applyEmail?: string;
};

/** 데이터베이스에서 오는 한 줄의 모양 (supabase/jobs.sql 과 칸 이름이 같다) */
type TitleRow = { id: number; title: string; region_group?: string | null; region?: string | null };
type DetailRow = {
  job_id: number;
  organization: string;
  region: string;
  deadline: string;
  source_url: string | null;
  schedule: string;
  target: string | null;
  headcount: number | null;
  description: string;
  qualifications: string | null;
  documents: string | null;
  apply_url: string | null;
  apply_email: string | null;
  jobs: { title: string; request_id?: number | null } | null;
};

/** 목록용 칸. 숨김 여부까지 받아 숨긴 공고를 뺀다 (getOpenJobs) */
const LIST_COLUMNS = "job_id, organization, region, deadline, jobs!inner(title, request_id, hidden_at)";

/** 공고 번호는 숫자만 받는다. 엉뚱한 주소(/jobs/abc)는 데이터베이스에 묻지 않고 '없음'으로 본다. */
function toJobId(id: string): number | null {
  return /^\d{1,15}$/.test(id) ? Number(id) : null;
}

/** 빈칸이나 공백만 있는 칸은 '없음'으로 본다. */
function text(value: string | null): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

function toSummary(row: Pick<DetailRow, "job_id" | "organization" | "region" | "deadline" | "jobs">): Job {
  return {
    id: String(row.job_id),
    title: row.jobs?.title ?? "",
    organization: row.organization,
    region: row.region,
    deadline: row.deadline,
    fromRequest: row.jobs?.request_id != null,
  };
}

function fail(what: string, error: { message: string }): never {
  throw new Error(`공고를 불러오지 못했습니다 (${what}): ${error.message}`);
}

/** 오늘(한국 날짜) 올라온 공고 중 아직 마감되지 않은 공고의 수. 누구나 볼 수 있다 (홈 화면). */
export async function getTodayJobCount(today: string): Promise<number> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("today_job_count", { today });
  if (error) fail("오늘 올라온 공고 수", error);
  return data as number;
}

/** 오늘(한국 날짜)이 마감일인 공고의 수. 누구나 볼 수 있다 (홈 화면 주황 상자, supabase/today-deadline-count.sql). */
export async function getTodayDeadlineCount(today: string): Promise<number> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("today_deadline_count", { today });
  if (error) fail("오늘 마감 공고 수", error);
  return data as number;
}

/**
 * 오늘(한국 날짜) 올라온, 마감 전 공고의 번호·제목 — 마감 가까운 순. 누구나 볼 수 있다.
 * 세는 기준은 getTodayJobCount 와 같다 (supabase/today-job-titles.sql).
 */
export async function getTodayJobTitles(today: string): Promise<JobTitle[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("today_job_titles", { today });
  if (error) fail("오늘 올라온 공고", error);
  return (data as TitleRow[]).map((row) => ({ id: String(row.id), title: row.title }));
}

/** 지원할 수 있는 공고의 번호·제목 — 비회원용. 마감이 지나지 않은 것만, 마감 가까운 순. */
export async function getOpenJobTitles(today: string): Promise<JobTitle[]> {
  const supabase = await createClient();
  // 마감 전 공고가 1,000건을 넘어도 다 보이게 나눠 읽는다 (lib/supabase/pages.ts). 함수가 정렬해서 돌려준다
  const { data, error } = await readAllPages<TitleRow>((from, to) => supabase.rpc("open_job_titles", { today }).range(from, to));
  if (error) fail("목록", error);
  return (data as TitleRow[]).map((row) => ({ id: String(row.id), title: row.title, regionGroup: row.region_group ?? undefined }));
}

/**
 * 지원할 수 있는 공고 — **회원용**. 마감이 지나지 않은 것만, 마감 가까운 순. 숨긴 공고는 뺀다.
 * 데이터베이스 규칙은 관리자에게 숨긴 공고도 내준다(관리 화면용). 그래서 여기서 따로 빼지 않으면, 관리자로 로그인했을 때
 * 홈·공고 목록에 중복으로 숨긴 공고까지 보였다 (2026-11-19: 엄궁초 공고가 2건, 전체 576건 — 비회원에게는 1건, 264건).
 */
export async function getOpenJobs(today: string): Promise<Job[]> {
  const supabase = await createClient();
  const { data, error } = await readAllPages((from, to) =>
    supabase
      .from("job_details")
      .select(LIST_COLUMNS)
      .gte("deadline", today)
      .is("jobs.hidden_at", null)
      .order("deadline")
      .order("job_id")
      .range(from, to),
  );
  if (error) fail("목록", error);
  return (data as unknown as DetailRow[]).map(toSummary);
}

/** 공고 하나의 번호·제목. 마감이 지난 공고도 돌려준다 (주소로 직접 들어온 경우). 없으면 null. */
export async function getJobTitle(id: string): Promise<JobTitleWithRegion | null> {
  const jobId = toJobId(id);
  if (jobId === null) return null;

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("job_title", { job_id: jobId });
  if (error) fail("제목", error);
  const row = (data as TitleRow[])[0];
  // region: supabase/job-region-public.sql 을 실행하기 전에는 오지 않는다 (그때는 꼬리표 없이 제목만)
  return row ? { id: String(row.id), title: row.title, region: row.region?.trim() || undefined } : null;
}

/** 공고 상세 하나 — **회원용**. 비회원이 부르면 데이터베이스가 아무것도 내주지 않아 null 이 된다. */
export async function getJobDetail(id: string): Promise<JobDetail | null> {
  const jobId = toJobId(id);
  if (jobId === null) return null;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("job_details")
    .select("*, jobs!inner(title, request_id)")
    .eq("job_id", jobId)
    .maybeSingle();
  if (error) fail("상세", error);
  if (!data) return null;

  const row = data as unknown as DetailRow;
  return {
    ...toSummary(row),
    sourceUrl: text(row.source_url),
    schedule: row.schedule,
    target: text(row.target),
    headcount: row.headcount ?? undefined,
    description: row.description,
    qualifications: text(row.qualifications),
    documents: text(row.documents),
    applyUrl: text(row.apply_url),
    applyEmail: text(row.apply_email),
  };
}
