import { toRpcArgs } from "@/lib/admin-job-schema";
import { MAX_ROWS, REQUIRED_COLUMN_NAMES, SAME_JOB_EXISTS, jobKeySet, jobKeys, parseJobSheet, titleKey } from "@/lib/job-excel";
import { addDays } from "@/lib/date";
import { readAllPages } from "@/lib/supabase/pages";
import { createServiceClient } from "@/lib/supabase/service";
import { deadlineReviewReasons } from "@/lib/deadline-review";
import { NO_BODY, tidyCollected } from "@/lib/readable-text";

/*
 * 수집 프로그램이 보낸 공고를 사이트에 넣는다 (/api/jobs/import 가 부른다).
 *
 * 들어오는 모양은 엑셀 '공고' 시트와 같다: 줄마다 { "제목": "...", "기관명": "...", ... }.
 * 엑셀 올리기와 같은 규칙(lib/job-excel.ts)으로 확인하므로 결과도 같다:
 *   - 사이트에 같은 공고가 이미 있으면 건너뜀 (같은 공고가 매일 다시 와도, 다른 곳에서 기관 이름을 붙인 제목으로 와도 한 번만 들어감.
 *     같은 공고인지는 lib/job-excel.ts 의 jobKeys: 제목이 같거나, 기관명이 같고 기관 이름을 뺀 제목이 같음)
 *   - 잘린 제목('...강사 모집 …채용...')으로 먼저 들어온 공고는, 원문 주소가 같은 전체 제목 줄이 오면 제목을 고침 (titleFixed)
 *   - 상세 내용은 수집 공고 규칙대로 정리해 넣음 (표에서 풀린 글 빼기, 800자까지, 끝에 같은 안내 한 줄. lib/readable-text.ts 의 tidyCollected)
 *   - 본문 없이 먼저 들어온 공고는 같은 공고 줄의 본문으로 채움 (bodyFilled)
 *   - 같은 자리의 다음 차수 공고(2차·재공고)가 오면 지난 차수 공고를 숨김 (superseded). 지난 차수 줄은 새로 넣지 않음
 *   - 같은 기관·마감일에 제목만 조금 다른 같은 공고는 새로 넣지 않고, 이미 둘이 보이면 나중 것을 숨김 (duplicatesHidden)
 *     제목·학교가 똑같은 복사본은 마감일이 달라도 가장 최근 것만 남김
 *   - '처리' 칸이 제외·보류면 건너뜀
 *   - 꼭 있어야 하는 칸이 비었거나 마감이 지났으면 넣지 않음 (이유를 돌려줌)
 */

export type ImportSummary = {
  /** 받은 줄 수 */
  received: number;
  /** 새로 들어간 공고 수 */
  created: number;
  /** 새로 들어간 공고 번호 (Threads 에 올릴 때 씀) */
  createdIds: number[];
  /** 일부러 건너뛴 줄 (이미 있음, 제외·보류) */
  skipped: { title: string; reason: string }[];
  /** 넣지 못한 줄 (칸 확인 실패, 저장 실패) */
  failed: { title: string; reason: string }[];
  /**
   * 이미 있는 공고인데 지역이 시도만('경남') 있어서, 새로 받은 더 자세한 지역('경남 창녕군')으로 바꾼 공고 수.
   * 수집 프로그램이 나중에 시군을 알아내도 같은 공고는 건너뛰므로, 지역만은 여기서 고친다.
   */
  regionUpdated: number;
  /**
   * 마감일을 믿기 어려워 '숨김'으로 넣은 공고 (수시 접수 등, lib/deadline-review.ts).
   * 운영자가 원문을 보고 마감일을 고친 뒤 관리자 공고 관리의 '숨김'에서 '다시 올리기'로 공개한다. 받는 문이 운영자 카톡으로 알린다.
   */
  review: { id: number; title: string; reasons: string[] }[];
  /**
   * 잘린 제목('...강사 모집 (간호사면허)【경총 … 채용...')으로 먼저 들어온 공고를, 원문 주소가 같은 전체 제목 줄로 고친 수.
   * 제목이 바뀌면 같은 공고로 알아보지 못하므로 여기서 고친다 (cutTitleFixedBy 참고).
   * 전체 제목 공고가 이미 따로 들어와 있으면 잘린 쪽을 숨긴다 (중복이라서).
   */
  titleFixed: number;
  /** 원문 링크 없이 먼저 들어온 공고에, 같은 공고 줄의 원문 링크를 채운 수 */
  sourceUrlFilled: number;
  /** 본문 없이 먼저 들어온 공고에, 같은 공고 줄의 본문을 넣은 수 (fillBodies) */
  bodyFilled: number;
  /** 같은 자리의 다음 차수 공고(2차·재공고)가 있어 숨긴 지난 차수 공고 (hideSupersededRounds). 받는 문이 카톡으로 알린다 */
  superseded: HiddenJob[];
  /** 같은 공고가 둘 보여 숨긴 쪽 (hideNearDuplicates: 제목만 조금 다름, 또는 제목이 같은 복사본). 받는 문이 카톡으로 알린다 */
  duplicatesHidden: HiddenJob[];
};

/**
 * 줄 목록(칸 이름 → 값)을 엑셀 시트 모양(첫 줄은 칸 이름)으로 바꾼다. 칸 이름은 처음 나온 순서.
 * 꼭 있어야 하는 칸은 어느 줄에도 없더라도 칸 이름 줄에 넣어 둔다. 그래야 '보류' 줄(마감일 없음)만 온 묶음도
 * 묶음 전체가 거절되지 않고 줄마다 확인된다 (보류면 건너뜀, 아니면 '마감일 …' 이유를 돌려줌).
 */
function toSheet(rows: Record<string, unknown>[]): unknown[][] {
  const header: string[] = [...REQUIRED_COLUMN_NAMES];
  for (const row of rows) {
    for (const name of Object.keys(row)) if (!header.includes(name)) header.push(name);
  }
  return [header, ...rows.map((row) => header.map((name) => row[name] ?? ""))];
}

export async function importJobs(
  rows: Record<string, unknown>[],
  hidden: boolean,
): Promise<ImportSummary | { error: string }> {
  const supabase = createServiceClient();
  if (!supabase) return { error: "SUPABASE_SECRET_KEY 환경 변수가 없어요." };

  const summary: ImportSummary = {
    received: rows.length,
    created: 0,
    createdIds: [],
    skipped: [],
    failed: [],
    review: [],
    regionUpdated: 0,
    titleFixed: 0,
    sourceUrlFilled: 0,
    bodyFilled: 0,
    superseded: [],
    duplicatesHidden: [],
  };
  if (rows.length === 0) return summary;
  if (rows.length > MAX_ROWS) return { error: `한 번에 ${MAX_ROWS}줄까지 받을 수 있어요.` };

  // 1,000건씩 끝까지 읽는다. 한 번에 읽으면 Supabase 가 1,000건에서 끊어, 그 뒤 공고를 없는 것으로 보고 또 만든다
  const { data: existingRows, error: readError } = await readAllPages((from, to) =>
    supabase
      .from("jobs")
      .select("id, title, request_id, hidden_at, job_details(organization, region, source_url, deadline)")
      .order("id")
      .range(from, to),
  );
  if (readError) {
    console.error("[import] 기존 공고 제목 읽기 실패", readError.code, readError.message);
    return { error: "기존 공고를 읽지 못했어요." };
  }
  type ExistingRow = {
    id: number;
    title: string;
    request_id: number | null;
    hidden_at: string | null;
    job_details: { organization: string; region: string; source_url: string | null; deadline: string | null } | null;
  };
  const existingJobs = (existingRows as unknown as ExistingRow[]).map((job) => ({
    id: job.id,
    title: job.title,
    organization: job.job_details?.organization,
    region: job.job_details?.region ?? "",
    sourceUrl: job.job_details?.source_url?.trim() ?? "",
    deadline: job.job_details?.deadline ?? "",
    hidden: job.hidden_at !== null,
    fromRequest: job.request_id !== null,
  }));
  // 잘린 제목으로 들어온 공고 (원문 주소 → 공고). 기관이 직접 올린 공고·숨긴 공고는 건드리지 않는다.
  const cutByUrl = new Map<string, (typeof existingJobs)[number]>();
  for (const job of existingJobs) {
    if (job.sourceUrl && !job.fromRequest && !job.hidden && isCutTitle(job.title)) cutByUrl.set(job.sourceUrl, job);
  }
  const titleDone = new Set<number>();
  /** 이 줄이 전체 제목을 가진, 잘린 제목 공고 (없으면 undefined) */
  const cutJobFor = (values: { title: string; sourceUrl: string }) => {
    const job = cutByUrl.get(values.sourceUrl.trim());
    return job && !titleDone.has(job.id) && cutTitleFixedBy(job.title, values.title) ? job : undefined;
  };
  const existing = jobKeySet(existingJobs);
  // 같은 공고 찾기용: 열쇠 → 이미 있는 공고 (지역 고치기에 씀)
  const byKey = new Map<string, (typeof existingJobs)[number]>();
  for (const job of existingJobs) for (const k of jobKeys(job.title, job.organization)) if (!byKey.has(k)) byKey.set(k, job);
  const regionFixed = new Set<number>();
  const urlFilled = new Set<number>();
  const bodyWanted = new Map<number, { body: string; title: string }>();
  const createdJobs: SeriesJob[] = [];

  const parsed = parseJobSheet(toSheet(rows), existing);
  if ("error" in parsed) return { error: parsed.error };

  for (const row of parsed.rows) {
    const title = row.values.title || `(${row.line - 1}번째 줄)`;
    if (row.skipped) {
      summary.skipped.push({ title, reason: row.problem ?? "건너뜀" });
      // 이미 있는 공고: 지역이 '경남'뿐이고 새로 받은 지역이 '경남 창녕군'처럼 더 자세하면 지역만 고친다
      if (row.problem === SAME_JOB_EXISTS) {
        const job = jobKeys(row.values.title, row.values.organization).map((k) => byKey.get(k)).find(Boolean);
        const region = row.values.region.trim();
        if (job && !job.fromRequest && !regionFixed.has(job.id) && betterRegion(job.region, region)) {
          const { error } = await supabase.from("job_details").update({ region }).eq("job_id", job.id);
          if (error) console.error("[import] 지역 고치기 실패", error.code, error.message);
          else {
            regionFixed.add(job.id);
            summary.regionUpdated += 1;
          }
        }
        // 원문 링크 없이 먼저 들어온 공고: 새로 받은 줄에 원문 링크가 있으면 채운다
        // (경남 시군 새올의 http:// 주소를 수집 프로그램이 빼고 보낸 적이 있다. 2026-11-04 창녕·거제·하동)
        const sourceUrl = row.values.sourceUrl.trim();
        if (job && !job.fromRequest && !job.sourceUrl && !urlFilled.has(job.id) && /^https?:\/\/\S+$/i.test(sourceUrl)) {
          const { error } = await supabase.from("job_details").update({ source_url: sourceUrl }).eq("job_id", job.id).is("source_url", null);
          if (error) console.error("[import] 원문 링크 채우기 실패", error.code, error.message);
          else {
            urlFilled.add(job.id);
            summary.sourceUrlFilled += 1;
          }
        }
        // 본문 없이 먼저 들어온 공고: 새로 받은 줄에 본문이 있으면 나중에 한꺼번에 채운다 (아래 fillBodies)
        if (job && !job.fromRequest && !bodyWanted.has(job.id)) {
          const body = tidyCollected(row.values.description, job.title);
          if (body !== NO_BODY) bodyWanted.set(job.id, { body, title: job.title });
        }
        // 전체 제목 공고가 이미 따로 있으면, 같은 원문의 잘린 제목 공고는 중복이라 숨긴다
        const cut = cutJobFor(row.values);
        if (job && cut && cut.id !== job.id) {
          titleDone.add(cut.id);
          const { error } = await supabase.from("jobs").update({ hidden_at: new Date().toISOString() }).eq("id", cut.id).is("hidden_at", null);
          if (error) console.error("[import] 잘린 제목 중복 숨기기 실패", error.code, error.message);
          else summary.titleFixed += 1;
        }
      }
      continue;
    }
    // 잘린 제목으로 먼저 들어온 공고가 있으면 새로 넣지 않고 그 공고의 제목을 고친다
    const cut = cutJobFor(row.values);
    if (cut) {
      titleDone.add(cut.id);
      if (await fixCutTitle(supabase, cut.id, cut.title, row.values.title)) summary.titleFixed += 1;
      summary.skipped.push({ title, reason: "잘린 제목으로 이미 있던 공고의 제목을 고쳤어요" });
      continue;
    }
    if (row.problem) {
      summary.failed.push({ title, reason: row.problem });
      continue;
    }
    // 같은 자리의 더 나중 차수 공고가 이미 있으면 지난 차수 줄은 넣지 않는다 ('… 공고(1차)' 뒤에 '… 공고(2차)'가 있음)
    // 같은 공고를 다른 게시판에 제목만 조금 다르게 올린 것 ('…및 학년말 방학 중…' / '…및 방학 중…')은 넣지 않는다
    if (existingJobs.some((job) => !job.fromRequest && nearDuplicate(job, row.values))) {
      summary.skipped.push({ title, reason: "같은 공고가 이미 있어요 (같은 기관·마감일, 제목이 조금 다름)" });
      continue;
    }
    if (existingJobs.some((job) => !job.fromRequest && laterRoundOf(job, row.values))) {
      summary.skipped.push({ title, reason: "같은 자리의 다음 차수 공고가 이미 있어요" });
      continue;
    }
    // 마감일을 믿기 어려운 공고(수시 접수 등)는 숨김으로 넣고 운영자가 확인한다.
    const reasons = deadlineReviewReasons(row.values);
    // 상세 내용은 '수집 공고 상세 내용 규칙'대로 정리해 넣는다 (표에서 풀린 글 빼기, 800자까지. lib/readable-text.ts)
    const values = { ...row.values, description: tidyCollected(row.values.description, row.values.title) };
    const { data, error } = await supabase.rpc("import_job", { ...toRpcArgs(values), p_hidden: hidden || reasons.length > 0 });
    if (error) {
      console.error("[import] 공고 저장 실패", error.code, error.message);
      summary.failed.push({ title, reason: "저장하지 못했어요" });
      continue;
    }
    summary.created += 1;
    if (data) {
      summary.createdIds.push(Number(data));
      createdJobs.push({
        id: Number(data),
        title: values.title,
        organization: values.organization,
        deadline: values.deadline,
        hidden: hidden || reasons.length > 0,
      });
    }
    if (data && reasons.length > 0) summary.review.push({ id: Number(data), title, reasons });
  }
  summary.bodyFilled = await fillBodies(supabase, bodyWanted);
  const series = [...existingJobs.filter((job) => !job.fromRequest), ...createdJobs];
  summary.superseded = await hideSupersededRounds(supabase, series);
  summary.duplicatesHidden = await hideNearDuplicates(supabase, series);
  return summary;
}

/*
 * 제목만 조금 다른 같은 공고 (2026-11-10)
 *
 * 학교는 같은 공고를 교육청 게시판과 교육지원청 게시판에 함께 올리면서 제목을 조금 다르게 쓴다
 * ('송정유치원 교육과정 겨울방학 및 학년말 방학 중 …' / '… 겨울방학 및 방학 중 …'). 제목이 똑같지 않아 같은 공고로 보지 못했다.
 * 기관명·마감일·차수가 같고, 연도·기호를 뺀 제목 한쪽이 다른 쪽에서 글자 몇 개를 뺀 것(빠진 글자가 4분의 1 이하)이면 같은 공고로 본다.
 * '방과후 영어 강사'와 '방과후 수학 강사'처럼 다른 낱말로 바뀐 제목은 같은 공고로 보지 않는다.
 */

/** short 의 글자가 long 안에 차례대로 모두 있는가 (long 에서 글자 몇 개를 빼면 short 가 되는가) */
function isSubsequence(short: string, long: string): boolean {
  let i = 0;
  for (const ch of long) if (i < short.length && ch === short[i]) i += 1;
  return i === short.length;
}

type DuplicateCandidate = { title: string; organization?: string; deadline?: string };

/*
 * 기관명이 다르게 적힌 같은 학교 (2026-11-17)
 *
 * 같은 공고가 게시판마다 기관명이 다르게 들어온다: '연천초등학교' / '연천초등학교병설유치원',
 * '구미신평초등학교' / '경상북도구미교육지원청'(제목에 '(구미신평초병설유)유치원'). 기관명이 같아야 같은 공고로 봐서
 * 사이트에 두 번 보였다. 기관명이나 (기관명이 학교가 아니면) 제목에서 읽은 학교 이름이 같으면 같은 기관으로 본다.
 */

const SCHOOL_SHORT: Record<string, string> = { 초등학교: "초", 중학교: "중", 고등학교: "고" };

/** 학교 이름: '연천초등학교병설유치원'·'연천초병설유치원'·'연천초등학교' → '연천초'. 학교가 아니면 "" */
export function schoolOf(text: string): string {
  const s = text.replace(/\((?:공립|사립|국립)\)/g, "").replace(/\s+/g, "");
  const annex = s.match(/([가-힣]{2,10}?)(?:초등학교|초)병설/);
  if (annex) return `${annex[1]}초`;
  const school = s.match(/([가-힣]{2,12}?)(초등학교|중학교|고등학교)/);
  return school ? school[1] + SCHOOL_SHORT[school[2]] : "";
}

/** 같은 자리 공고를 묶어 볼 기관 열쇠: 학교 이름(기관명, 학교가 아니면 제목에서), 없으면 기관명 */
function institutionKey(job: { title: string; organization?: string }): string {
  const org = (job.organization ?? "").replace(/\s+/g, "");
  return schoolOf(org) || schoolOf(job.title) || org;
}

/*
 * 기관명이 다르게 적힌 같은 시설 (2026-12-21)
 *
 * 구청 산하 시설 공고는 같은 공고가 구청 고시(기관 '부산 해운대구청 가족복지과'), 시설 게시판('해운대청소년문화의집'),
 * 부산일자리정보망('부산광역시 해운대구청')에 함께 올라온다. 기관명이 셋 다 달라 같은 공고로 보지 못해 사이트에 3건이 보였다
 * ('해운대청소년문화의집 방과후 아카데미 전문강사 공개 채용 공고' / '방과후아카데미 전문강사 모집 공고 입니다.' / …).
 * 학교가 아닌 공고는 기관명이나 제목에서 읽은 시설 이름(청소년문화의집·복지관·도서관 등, 앞에 고유한 이름이 붙은 것)이 같으면
 * 같은 기관으로 본다. 마감일·차수가 같고 제목이 거의 같아야 같은 공고로 보는 것은 그대로다.
 */

/** 시설 이름 끝말. 긴 것부터 (복지관보다 종합사회복지관을 먼저) */
const FACILITY_KINDS = [
  "청소년문화의집",
  "청소년수련관",
  "청소년수련원",
  "청소년센터",
  "종합사회복지관",
  "사회복지관",
  "노인복지관",
  "장애인복지관",
  "복지관",
  "평생학습관",
  "평생교육관",
  "도서관",
  "문화재단",
  "국민체육센터",
  "체육센터",
  "문화원",
  "여성회관",
  "과학관",
];
const FACILITY = new RegExp(`(?<![가-힣])([가-힣]{2,12}?)(${FACILITY_KINDS.join("|")})`);
/** 시설 이름 앞말로 쓰기에 흔한 낱말 ('구립도서관'·'종합사회복지관'만으로는 어느 시설인지 모른다) */
const FACILITY_GENERIC = /^(?:구립|시립|군립|공립|국립|도립|종합|지역|어린이|작은|마을)$/;

/**
 * 시설 이름 열쇠: '해운대청소년문화의집'·'부산광역시 해운대청소년문화의집' → '해운대|청소년문화의집'.
 * 앞의 시·도 이름과 끝의 구·군·시는 뺀다. 시설이 아니거나 이름이 흔하면 ""
 */
export function facilityOf(text: string): string {
  const m = text.replace(/\((?:공립|사립|국립)\)/g, "").match(FACILITY);
  if (!m) return "";
  let name = m[1].replace(/^(?:부산|울산|대구|경상남도|경상북도|경남|경북)(?:광역시|특별시)?/, "");
  if (name.length > 2) name = name.replace(/[구군시]$/, "");
  return name.length >= 2 && !FACILITY_GENERIC.test(name) ? `${name}|${m[2]}` : "";
}

/** 같은 공고를 낼 기관인가: 기관명이 같거나, 학교 이름이 같거나, (둘 다 학교가 아니면) 시설 이름이 같음 */
function sameInstitution(a: { title: string; organization?: string }, b: { title: string; organization?: string }): boolean {
  const orgA = (a.organization ?? "").replace(/\s+/g, "");
  const orgB = (b.organization ?? "").replace(/\s+/g, "");
  if (orgA && orgA === orgB) return true;
  const schoolA = schoolOf(orgA) || schoolOf(a.title);
  const schoolB = schoolOf(orgB) || schoolOf(b.title);
  if (schoolA || schoolB) return schoolA === schoolB;
  const facilityA = facilityOf(a.organization ?? "") || facilityOf(a.title);
  return facilityA !== "" && facilityA === (facilityOf(b.organization ?? "") || facilityOf(b.title));
}

/** 비교에 상관없는 낱말: 공고 표시·수정·긴급 (같은 공고를 '…모집'·'…모집 공고문'·'(수정)…'·'…공개 채용'으로 다시 올림) */
const FILLER_WORDS = /공고문|공고|안내|채용|모집|수정|긴급|급구|공개|입니다/g;

/**
 * 같은 공고인지 볼 제목: 차수·연도·기호·학교 이름·두 기관 이름·군더더기 낱말을 뺀다.
 * a: 이 제목의 공고, b: 비교할 다른 공고
 */
function duplicateTitle(title: string, a: DuplicateCandidate, b: DuplicateCandidate): string {
  let t = seriesTitle(title);
  const school = schoolOf(a.organization ?? "") || schoolOf(a.title);
  // '연천초' → '연천초등학교병설유치원'·'구미신평초병설유)유치원'·'연천초' 를 뺀다 ('○○중학교'는 '○○중'+'학교')
  if (school) t = t.replace(new RegExp(`${school}(?:등학교|학교)?(?:병설유치원|병설유|병설)?(?:유치원)?`, "g"), "");
  for (const org of [a.organization, b.organization]) {
    const name = (org ?? "").replace(/[^0-9A-Za-z가-힣]/g, "");
    if (name) t = t.split(name).join("");
  }
  // 시설 이름('해운대청소년문화의집')을 뺀다: 한쪽 제목에만 시설 이름이 있어도 같은 제목으로 보게
  if (!school) {
    const facility = t.match(FACILITY);
    if (facility) t = t.split(facility[0]).join("");
  }
  return t.replace(FILLER_WORDS, "");
}

/** a 와 b 가 제목만 조금 다른 같은 공고인가 */
export function nearDuplicate(a: DuplicateCandidate, b: DuplicateCandidate): boolean {
  // 마감일 비교가 가장 가벼워 먼저 본다 (공고 수천 건을 서로 비교한다)
  if (!a.deadline || a.deadline !== b.deadline || !sameInstitution(a, b) || roundOf(a.title) !== roundOf(b.title)) return false;
  const ta = duplicateTitle(a.title, a, b);
  const tb = duplicateTitle(b.title, b, a);
  if (ta === tb) return ta.length >= 8;
  const [short, long] = ta.length <= tb.length ? [ta, tb] : [tb, ta];
  return short.length >= 10 && short.length * 4 >= long.length * 3 && isSubsequence(short, long);
}

/** 제목만 조금 다른 같은 공고가 둘 이상 보이면 나중에 올라간 쪽(번호가 큰 쪽)을 숨긴다. 숨긴 공고 목록. */
async function hideNearDuplicates(
  supabase: NonNullable<ReturnType<typeof createServiceClient>>,
  jobs: SeriesJob[],
): Promise<HiddenJob[]> {
  const visible = jobs.filter((job) => !job.hidden).sort((x, y) => x.id - y.id);
  const dup = new Map<number, SeriesJob>();
  // 제목·학교가 똑같은 복사본: 마감일이 달라도 같은 공고다. 가장 최근에 받은 것(번호가 가장 큰 것)만 남긴다
  // (2026-11-17: 받는 문이 공고를 1,000건만 읽던 동안 같은 공고가 브리핑마다 다시 만들어졌고, 그사이 마감일을
  // 고쳐 읽은 복사본은 마감일이 달라 아래 규칙에 걸리지 않았다. '부산공업고등학교 시간강사 채용 공고(일본어)' 2건)
  const copies = new Map<string, SeriesJob[]>();
  for (const job of visible) {
    const key = `${institutionKey(job)}|${titleKey(job.title)}`;
    copies.set(key, [...(copies.get(key) ?? []), job]);
  }
  for (const group of copies.values()) for (const older of group.slice(0, -1)) dup.set(older.id, older);
  visible.forEach((job, i) => {
    if (dup.has(job.id)) return;
    for (const later of visible.slice(i + 1)) if (!dup.has(later.id) && nearDuplicate(job, later)) dup.set(later.id, later);
  });
  if (dup.size === 0) return [];
  const { data, error } = await supabase
    .from("jobs")
    .update({ hidden_at: new Date().toISOString() })
    .in("id", [...dup.keys()])
    .is("hidden_at", null)
    .select("id");
  if (error) {
    console.error("[import] 같은 공고(제목 조금 다름) 숨기기 실패", error.code, error.message);
    return [];
  }
  return (data as { id: number }[]).map((r) => {
    const job = dup.get(r.id);
    return { id: r.id, title: job?.title ?? "", organization: job?.organization ?? "" };
  });
}

/**
 * 같은 공고가 두 번 올라가 하나를 숨긴 카톡 문구.
 * 예) [강사잇다] 같은 공고가 두 번 올라가 1건을 숨겼어요
 *     • 송정유치원 교육과정 겨울방학 및 방학… (송정유치원)
 */
export function duplicateKakaoText(items: HiddenJob[]): string {
  return kakaoListText(
    `[강사잇다] 같은 공고가 두 번 올라가 ${items.length}건을 숨겼어요`,
    items.map((item) => `${shortTitle(item.title)} (${item.organization})`),
    "같은 기관의 같은 공고(제목이 같거나 조금 다름)를 하나만 남겼어요. 잘못 숨겼으면 '다시 올리기'를 눌러 주세요.",
  );
}

/*
 * 지난 차수 공고 숨기기 (2026-11-06)
 *
 * 학교는 지원자가 없으면 같은 자리를 '(2차)', '재공고'로 다시 올린다. 수집 프로그램은 이것을 다른 공고로 보내서
 * 사이트에 1차와 2차가 함께 남았다 ('[형곡초등학교] 계약제교원(전일제강사_1,2학년 담임, 전담) 채용 공고(1차)'와 '(2차)').
 * 기관명이 같고, 연도·차수 표시를 뺀 제목이 거의 같으면(글자 짝 겹침 0.85 이상) 같은 자리로 보고, 차수가 낮은 쪽을 숨긴다.
 * '(전일제강사_체육)'과 '(전일제강사_체육 전담)'은 같은 자리(0.88), '1,2학년 담임'과 '체육'은 다른 자리(0.67)로 본다.
 */

/** 차수 표시: '(2차)', '2차', '제2차', '재공고', '재재공고', '(재)' ('1차시'는 아님) */
const ROUND_MARK = /\(?\s*(?:제\s*)?(\d{1,2})\s*차(?!시)\s*\)?|\(?\s*(재+)\s*공고\s*\)?|\(\s*재\s*\)/g;
/** 같은 자리로 볼 제목 닮음 정도 */
const SAME_SERIES = 0.85;

type SeriesJob = { id: number; title: string; organization?: string; deadline?: string; hidden: boolean };

/** 차수: '(2차)' → 2, '재공고' → 2, '재재공고' → 3, 표시 없으면 1 */
export function roundOf(title: string): number {
  let round = 1;
  for (const m of title.matchAll(ROUND_MARK)) {
    if (m[1]) round = Math.max(round, Number(m[1]));
    else if (m[2]) round = Math.max(round, m[2].length + 1);
    else round = Math.max(round, 2);
  }
  return round;
}

/** 차수·연도·기관 이름·기호를 뺀 제목 (같은 자리인지 비교용) */
function seriesTitle(title: string, organization = ""): string {
  const org = organization.replace(/\s+/g, "");
  return title
    .replace(ROUND_MARK, " ")
    .replace(/20\d\d\s*(?:학년도|년도|년)?/g, " ")
    .replace(/\s+/g, "")
    .split(org || "\u0000")
    .join("")
    .replace(/[^0-9A-Za-z가-힣]/g, "");
}

function bigrams(s: string): Map<string, number> {
  const out = new Map<string, number>();
  for (let i = 0; i < s.length - 1; i += 1) out.set(s.slice(i, i + 2), (out.get(s.slice(i, i + 2)) ?? 0) + 1);
  return out;
}

/** 글자 짝(두 글자씩) 겹침 정도 0~1 */
function likeness(a: string, b: string): number {
  if (a.length < 2 || b.length < 2) return a === b ? 1 : 0;
  const A = bigrams(a);
  const B = bigrams(b);
  let common = 0;
  for (const [k, n] of A) common += Math.min(n, B.get(k) ?? 0);
  return (2 * common) / (a.length - 1 + (b.length - 1));
}

/** a 와 b 가 같은 자리 공고인가 (기관명 같고 차수 뺀 제목이 거의 같음) */
export function sameSeries(a: { title: string; organization?: string }, b: { title: string; organization?: string }): boolean {
  // 기관명이 '서명초등학교' / '서명초병설유치원'처럼 달라도 학교가 같으면 같은 기관으로 본다 (sameInstitution)
  if (!sameInstitution(a, b)) return false;
  const ta = duplicateTitle(a.title, a, b);
  const tb = duplicateTitle(b.title, b, a);
  return Math.min(ta.length, tb.length) >= 8 && likeness(ta, tb) >= SAME_SERIES;
}

/** later 가 earlier 와 같은 자리의 더 나중 차수 공고인가 */
function laterRoundOf(later: { title: string; organization?: string }, earlier: { title: string; organization?: string }): boolean {
  return roundOf(later.title) > roundOf(earlier.title) && sameSeries(later, earlier);
}

/** 같은 자리의 더 나중 차수 공고가 있는, 아직 보이는 공고를 숨긴다. 숨긴 공고 목록. */
async function hideSupersededRounds(
  supabase: NonNullable<ReturnType<typeof createServiceClient>>,
  jobs: SeriesJob[],
): Promise<HiddenJob[]> {
  // 기관(학교)별로 묶어 그 안에서만 비교한다. 기관명이 '서명초등학교'/'서명초병설유치원'처럼 달라도 같은 학교면 한 묶음
  const byOrg = new Map<string, SeriesJob[]>();
  for (const job of jobs) {
    const key = institutionKey(job);
    if (key) byOrg.set(key, [...(byOrg.get(key) ?? []), job]);
  }
  const stale = new Map<number, SeriesJob>();
  for (const group of byOrg.values()) {
    if (group.length < 2) continue;
    for (const older of group) {
      if (!older.hidden && group.some((newer) => newer.id !== older.id && laterRoundOf(newer, older))) stale.set(older.id, older);
    }
  }
  if (stale.size === 0) return [];
  const { data, error } = await supabase
    .from("jobs")
    .update({ hidden_at: new Date().toISOString() })
    .in("id", [...stale.keys()])
    .is("hidden_at", null)
    .select("id");
  if (error) {
    console.error("[import] 지난 차수 공고 숨기기 실패", error.code, error.message);
    return [];
  }
  return (data as { id: number }[]).map((r) => {
    const job = stale.get(r.id);
    return { id: r.id, title: job?.title ?? "", organization: job?.organization ?? "" };
  });
}

/**
 * 지난 차수 공고를 숨긴 카톡 문구.
 * 예) [강사잇다] 다음 차수 공고가 올라와 지난 공고 1건을 숨겼어요
 *     • [형곡초등학교] 계약제교원(전일제강사_1,… (형곡초등학교)
 */
export function supersededKakaoText(items: HiddenJob[]): string {
  return kakaoListText(
    `[강사잇다] 다음 차수 공고가 올라와 지난 공고 ${items.length}건을 숨겼어요`,
    items.map((item) => `${shortTitle(item.title)} (${item.organization})`),
    "같은 자리의 2차·재공고가 있어 지난 차수 공고를 숨겼어요. 잘못 숨겼으면 '다시 올리기'를 눌러 주세요.",
  );
}

/**
 * 본문 없이 먼저 들어온 공고(상세 내용이 예전 안내 글뿐이라 화면에 NO_BODY 한 줄만 보이는 공고)에, 같은 공고 줄로 받은 본문을 넣는다.
 * 상세 내용 통일(2026-11-05) 전에 부산·경북·울산 수집 프로그램은 본문 대신 제목·분야·접수 마감·원문 주소만 보냈다.
 * 본문이 이미 있는 공고는 건드리지 않는다 (운영자가 고친 글을 덮어쓰지 않게). 넣은 공고 수.
 */
async function fillBodies(
  supabase: NonNullable<ReturnType<typeof createServiceClient>>,
  wanted: Map<number, { body: string; title: string }>,
): Promise<number> {
  if (wanted.size === 0) return 0;
  const ids = [...wanted.keys()];
  const stubs: number[] = [];
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await supabase.from("job_details").select("job_id, description").in("job_id", ids.slice(i, i + 200));
    if (error) {
      console.error("[import] 본문 채우기용 상세 내용 읽기 실패", error.code, error.message);
      return 0;
    }
    for (const r of data as { job_id: number; description: string }[]) {
      if (tidyCollected(r.description, wanted.get(r.job_id)?.title) === NO_BODY) stubs.push(r.job_id);
    }
  }
  let filled = 0;
  for (const id of stubs) {
    const { error } = await supabase.from("job_details").update({ description: wanted.get(id)?.body }).eq("job_id", id);
    if (error) console.error("[import] 본문 채우기 실패", error.code, error.message);
    else filled += 1;
  }
  return filled;
}

/*
 * 지난 공고 지우기 (2026-11-17)
 *
 * 마감일이 지난 지 한 달(OLD_JOB_DAYS)이 넘은 수집 공고는 지운다. 공고가 1,000건을 넘어 쌓이면서 관리자 목록·중복 확인이
 * 무거워졌고, 오래 지난 공고는 다시 볼 일이 없다. 기관이 직접 올린 공고(request_id 있음)는 지원 기록이 걸려 있어 남긴다.
 * 지우면 그 공고의 상세·관심 공고·스레드 게시 기록도 함께 지워진다 (데이터베이스 on delete cascade). 되돌릴 수 없다.
 * 수집 프로그램은 마감 전 공고만 보내므로 지운 공고가 다시 들어오지 않는다.
 */

/** 마감일이 이 날수보다 더 지난 수집 공고를 지운다 */
export const OLD_JOB_DAYS = 30;

/** 마감일이 OLD_JOB_DAYS 일보다 더 지난 수집 공고를 지운다. 지운 공고 수 (실패하면 0). */
export async function deleteOldJobs(today: string): Promise<number> {
  const supabase = createServiceClient();
  if (!supabase) return 0;
  const cutoff = addDays(today, -OLD_JOB_DAYS);
  const { data, error } = await readAllPages((from, to) =>
    supabase
      .from("job_details")
      .select("job_id, jobs!inner(request_id)")
      .lt("deadline", cutoff)
      .is("jobs.request_id", null)
      .order("job_id")
      .range(from, to),
  );
  if (error) {
    console.error("[import] 지난 공고 찾기 실패", error.code, error.message);
    return 0;
  }
  const ids = (data as unknown as { job_id: number }[]).map((r) => r.job_id);
  let deleted = 0;
  for (let i = 0; i < ids.length; i += 200) {
    const { data: gone, error: deleteError } = await supabase
      .from("jobs")
      .delete()
      .in("id", ids.slice(i, i + 200))
      .is("request_id", null)
      .select("id");
    if (deleteError) {
      console.error("[import] 지난 공고 지우기 실패", deleteError.code, deleteError.message);
      break;
    }
    deleted += (gone as { id: number }[]).length;
  }
  return deleted;
}

/** 앞이나 끝이 '...'·'…'로 잘린 제목 */
const CUT_EDGES = /^\s*(?:\.{2,}|…)|(?:\.{2,}|…)\s*$/g;

/** 수집할 때 잘린 제목인가 ('...강사 모집 (간호사면허)【경총 중장년내일센터 채용...') */
export function isCutTitle(title: string): boolean {
  return new RegExp(CUT_EDGES.source).test(title);
}

/**
 * incoming 이 잘린 제목 cut 의 전체 제목인가: incoming 은 잘리지 않았고, cut 에서 '...'를 뺀 글이 incoming 안에 있다.
 * 예) '...강사 모집 (간호사면허)【경총 중장년내일센터 채용...' → '요양보호사 교육원 강사 모집 (간호사면허)【경총 중장년내일센터 채용대행】'
 */
export function cutTitleFixedBy(cut: string, incoming: string): boolean {
  const core = cut.replace(CUT_EDGES, "").replace(/\s+/g, "");
  return isCutTitle(cut) && !isCutTitle(incoming) && core.length >= 6 && incoming.replace(/\s+/g, "").includes(core);
}

/** 잘린 제목을 전체 제목으로 바꾼다. 상세 내용 첫머리에 잘린 제목이 그대로 들어 있으면 그것도 바꾼다. */
async function fixCutTitle(
  supabase: NonNullable<ReturnType<typeof createServiceClient>>,
  id: number,
  cut: string,
  full: string,
): Promise<boolean> {
  const { error } = await supabase.from("jobs").update({ title: full }).eq("id", id);
  if (error) {
    console.error("[import] 잘린 제목 고치기 실패", error.code, error.message);
    return false;
  }
  const { data } = await supabase.from("job_details").select("description").eq("job_id", id).maybeSingle();
  const description = (data as { description: string } | null)?.description ?? "";
  if (description.includes(cut)) {
    const { error: e } = await supabase.from("job_details").update({ description: description.split(cut).join(full) }).eq("job_id", id);
    if (e) console.error("[import] 잘린 제목(상세 내용) 고치기 실패", e.code, e.message);
  }
  return true;
}

/** 지금 지역이 시도만('경남')이고 새 지역이 그 시도의 시군·구('경남 창녕군')면 true */
export function betterRegion(current: string, incoming: string): boolean {
  const now = current.trim();
  return now !== "" && !now.includes(" ") && incoming.startsWith(`${now} `) && incoming.length > now.length + 1;
}

/**
 * 숨김으로 받은 공고 카톡 문구. 카카오 글 메시지는 200자까지라 제목은 줄여 쓰고, 넘치는 공고는 "외 N건"으로 묶는다.
 * 예) [강사잇다] 마감일 확인이 필요한 공고 2건을 숨김으로 받았어요
 *     • 2026학년도 2학기 대덕여자고등학교 푸른꿈… (수시 접수)
 */
export function reviewKakaoText(items: ImportSummary["review"]): string {
  return kakaoListText(
    `[강사잇다] 마감일 확인이 필요한 공고 ${items.length}건을 숨김으로 받았어요`,
    items.map((item) => `${shortTitle(item.title)} (${item.reasons.join(", ")})`),
    "원문에서 마감일을 확인해 고친 뒤 '다시 올리기'를 눌러 주세요.",
  );
}

/**
 * 원문에서 내려가 숨긴 공고 카톡 문구.
 * 예) [강사잇다] 원문에서 내려간 공고 1건을 숨겼어요
 *     • 11월 전일제 강사 모집 공고 (동포초등학교)
 */
export function hiddenKakaoText(items: HiddenJob[]): string {
  return kakaoListText(
    `[강사잇다] 원문에서 내려간 공고 ${items.length}건을 숨겼어요`,
    items.map((item) => `${shortTitle(item.title)} (${item.organization})`),
    "학교·기관이 원문 공고를 내려 사이트에서도 숨겼어요. 다시 올라오면 '다시 올리기'를 눌러 주세요.",
  );
}

function shortTitle(title: string): string {
  return title.length > 24 ? `${title.slice(0, 24)}…` : title;
}

/** 카카오 글 메시지(200자까지): 머리말 + "• 줄" 목록 + 꼬리말. 넘치는 줄은 "외 N건"으로 묶는다. */
function kakaoListText(head: string, items: string[], tail: string): string {
  const end = `\n${tail}`;
  const lines: string[] = [];
  for (const [i, item] of items.entries()) {
    const line = `\n• ${item}`;
    const rest = items.length - i - 1;
    const more = rest > 0 ? `\n외 ${rest}건` : "";
    if ((head + lines.join("") + line + more + end).length > 200) {
      lines.push(`\n외 ${items.length - i}건`);
      break;
    }
    lines.push(line);
  }
  return head + lines.join("") + end;
}

/** 원문에서 내려가 사이트에서 숨긴 공고 */
export type HiddenJob = { id: number; title: string; organization: string };

/** 수집 프로그램이 한 번에 보내는 '원문에서 내려간 공고' 주소 수 한도 */
export const MAX_REMOVED = 100;

/**
 * 원문에서 내려간 공고 숨기기. 수집 프로그램이 받는 문에 removed(원문 주소 목록)로 보낸다.
 *
 * 학교가 원문 공고를 지우면 원문 링크는 '사이트 오류'가 되는데, 사이트에는 마감일까지 남아 있었다
 * (2026-11-01 동포초 11월 전일제 강사). 경남 수집 프로그램이 목록에서 사라지고 상세도 열리지 않는 공고를 찾아
 * removed.json 으로 알리면, 울산 브리핑이 그 원문 주소를 여기로 보낸다.
 *
 * 원문 링크가 같고, 아직 숨기지 않았고, 마감 전이고, 기관이 강사잇다에 직접 올린 공고가 아닌 것만 숨긴다
 * (지우지 않는다. 관리자 공고 관리의 '숨김'에서 '다시 올리기'로 되돌릴 수 있다). 이미 숨긴 공고는 그대로라 여러 번 받아도 된다.
 */
export async function hideRemovedJobs(urls: string[], today: string): Promise<HiddenJob[] | { error: string }> {
  const wanted = [...new Set(urls.map((u) => u.trim()).filter((u) => /^https?:\/\//i.test(u)))].slice(0, MAX_REMOVED);
  if (wanted.length === 0) return [];
  const supabase = createServiceClient();
  if (!supabase) return { error: "SUPABASE_SECRET_KEY 환경 변수가 없어요." };

  const { data, error } = await supabase
    .from("job_details")
    .select("job_id, organization, deadline, source_url, jobs!inner(title, hidden_at, request_id)")
    .in("source_url", wanted);
  if (error) {
    console.error("[import] 내려간 공고 찾기 실패", error.code, error.message);
    return { error: "내려간 공고를 찾지 못했어요." };
  }
  type Row = { job_id: number; organization: string; deadline: string; jobs: { title: string; hidden_at: string | null; request_id: number | null } | null };
  const targets = (data as unknown as Row[]).filter(
    (r) => r.jobs && r.jobs.hidden_at === null && r.jobs.request_id === null && r.deadline >= today,
  );
  if (targets.length === 0) return [];

  const { data: updated, error: updateError } = await supabase
    .from("jobs")
    .update({ hidden_at: new Date().toISOString() })
    .in("id", targets.map((r) => r.job_id))
    .is("hidden_at", null)
    .select("id");
  if (updateError) {
    console.error("[import] 내려간 공고 숨기기 실패", updateError.code, updateError.message);
    return { error: "내려간 공고를 숨기지 못했어요." };
  }
  const done = new Set((updated as { id: number }[]).map((r) => r.id));
  return targets
    .filter((r) => done.has(r.job_id))
    .map((r) => ({ id: r.job_id, title: r.jobs?.title ?? "", organization: r.organization }));
}
