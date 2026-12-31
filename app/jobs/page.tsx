import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import JobCard from "@/components/job-card";
import JobSearch from "@/components/job-search";
import Pagination, { parsePageParam } from "@/components/pagination";
import RegionTabs from "@/components/region-tabs";
import { todayInSeoul } from "@/lib/date";
import { matchesQuery, parseQueryParam, queryWords } from "@/lib/job-search";
import { type Job, type JobTitle, getOpenJobTitles, getOpenJobs, getTodayJobTitles } from "@/lib/jobs";
import { getCurrentMember, getMemberType } from "@/lib/member";
import { getMySavedJobIds } from "@/lib/saved-jobs";
import { countByRegion, parseRegionParam, regionGroupOfJob } from "@/lib/regions";

export const metadata: Metadata = { title: "채용정보" };

/** 한 페이지에 보여 주는 공고 수 (PC 2칸·3칸 배치에 나눠떨어지게) */
const PAGE_SIZE = 24;

/**
 * 공고 목록. 주소 끝에 ?view=today 가 붙으면 '오늘 올라온 공고'만 보여준다 (홈에서 들어옴).
 * ?region=부산 이 붙으면 그 권역만 보여준다 (지역 탭, lib/regions.ts).
 * ?q=검색어 가 붙으면 그 말이 들어간 공고만 보여준다 (검색칸, lib/job-search.ts).
 * ?page=2 가 붙으면 그 페이지의 공고 24건을 보여준다 (components/pagination.tsx). 탭·검색어를 바꾸면 1페이지로 돌아간다.
 */
export default async function JobsPage({ searchParams }: PageProps<"/jobs">) {
  // 오늘 날짜와 로그인 상태에 따라 달라지므로, 열 때마다 새로 그린다.
  await connection();
  const today = todayInSeoul();
  const params = await searchParams;
  const onlyToday = params.view === "today";
  const region = parseRegionParam(params.region);
  const query = parseQueryParam(params.q);

  // 회원은 기관·지역·마감일까지, 비회원은 제목만 받는다.
  const member = await getCurrentMember();
  let jobs: (Job | JobTitle)[] = member ? await getOpenJobs(today) : await getOpenJobTitles(today);
  // 관심 공고 별: 강사 회원은 담은 공고 표시, 비회원은 누르면 로그인, 기관 회원은 별 없음
  const memberType = member ? await getMemberType() : null;
  const savedIds = member && memberType !== "기관" ? await getMySavedJobIds() : null;

  if (onlyToday) {
    const todayIds = new Set((await getTodayJobTitles(today)).map((job) => job.id));
    jobs = jobs.filter((job) => todayIds.has(job.id));
  }
  // 검색: 먼저 검색어로 줄이고, 지역 탭 숫자는 그 결과 기준으로 센다
  const words = queryWords(query);
  if (words.length > 0) jobs = jobs.filter((job) => matchesQuery(job, words));
  // 지역 탭: 숫자는 탭을 고르기 전 목록 기준, 보여주는 목록만 고른 권역으로 줄인다
  const counts = countByRegion(jobs);
  const total = jobs.length;
  if (region) jobs = jobs.filter((job) => regionGroupOfJob(job) === region);
  // 페이지: 없는 페이지(?page=99)면 마지막 페이지를 보여준다
  const totalPages = Math.max(1, Math.ceil(jobs.length / PAGE_SIZE));
  const page = Math.min(parsePageParam(params.page), totalPages);
  const pageJobs = jobs.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const listParams: Record<string, string> = {
    ...(onlyToday ? { view: "today" } : {}),
    ...(region ? { region } : {}),
    ...(query ? { q: query } : {}),
  };

  // 오늘 보기 켜고 끄기 (검색어·지역은 남긴다)
  const toggleParams = new URLSearchParams({ ...(onlyToday ? {} : { view: "today" }), ...(region ? { region } : {}), ...(query ? { q: query } : {}) });
  const todayToggleHref = toggleParams.toString() ? `/jobs?${toggleParams}` : "/jobs";

  return (
    <section>
      <h1 className="text-[26px] font-bold leading-snug tracking-tight md:text-[30px]">
        {onlyToday ? "오늘 올라온 공고" : "채용정보"}
      </h1>
      <p className="mt-1.5 text-sm text-muted md:text-[15px]">
        {query ? (
          <>
            <span className="font-semibold text-ink">&lsquo;{query}&rsquo;</span> 검색 결과{region ? ` (${region})` : ""}{" "}
          </>
        ) : (
          <>
            {region ? `${region} ` : ""}
            {onlyToday ? "오늘 올라온 공고" : "지원가능한 공고"}{" "}
          </>
        )}
        <span className="nums font-bold text-brand">{jobs.length}</span>건 · 마감 가까운 순
      </p>

      {/* 검색어·오늘 보기·지역은 서로 남긴다: 검색해도 지역 탭이 유지되고, 탭을 눌러도 검색어가 유지된다.
          오른쪽(휴대폰은 아래) 버튼: 오늘 올라온 공고만 보기 ↔ 전체 공고 보기 */}
      <div className="mt-4 flex flex-col gap-2 md:mt-6 md:flex-row md:items-center md:gap-3">
        <div className="min-w-0 flex-1">
          <JobSearch
            query={query}
            basePath="/jobs"
            surface="blue"
            placeholder="강의 분야, 기관, 지역으로 찾기"
            keepParams={{ ...(onlyToday ? { view: "today" } : {}), ...(region ? { region } : {}) }}
          />
        </div>
        <Link
          href={todayToggleHref}
          aria-pressed={onlyToday}
          className={`flex h-11 shrink-0 items-center justify-center self-start rounded-control border px-4 text-[14px] font-bold transition-colors md:h-14 md:self-auto md:px-5 md:text-[15px] ${
            onlyToday ? "border-brand bg-brand text-white hover:bg-brand/90" : "border-line bg-white text-brand hover:border-brand/40"
          }`}
        >
          {onlyToday ? "전체 공고 보기" : "오늘 올라온 공고"}
        </Link>
      </div>
      <div className="mt-3 md:mt-4">
        <RegionTabs active={region} counts={counts} total={total} basePath="/jobs" keepParams={{ ...(onlyToday ? { view: "today" } : {}), ...(query ? { q: query } : {}) }} />
      </div>

      {jobs.length === 0 ? (
        <p className="mt-4 rounded-card border border-line bg-white p-5 text-sm text-muted">
          {query
            ? `'${query}' 에 맞는 공고가 없습니다. 다른 말로 찾아보거나 '지우기'를 눌러 전체 공고를 보세요.`
            : onlyToday
              ? "오늘은 아직 새로 올라온 공고가 없습니다."
              : region
                ? `지금 ${region} 지역에는 지원할 수 있는 공고가 없습니다.`
                : "지금은 지원할 수 있는 공고가 없습니다."}
        </p>
      ) : (
        <ul className="mt-4 grid grid-cols-1 gap-3 md:mt-6 md:grid-cols-2 md:gap-4 lg:grid-cols-3">
          {pageJobs.map((job) => (
            <li key={job.id}>
              <JobCard
                job={job}
                today={today}
                save={!member ? { loginNext: "/jobs" } : savedIds ? { saved: savedIds.has(job.id) } : undefined}
              />
            </li>
          ))}
        </ul>
      )}
      <Pagination page={page} totalPages={totalPages} basePath="/jobs" keepParams={listParams} />
    </section>
  );
}
