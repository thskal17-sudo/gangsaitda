import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import type { ReactNode } from "react";
import { URGENT_DAYS } from "@/components/job-card";
import { AD_INQUIRY_HREF, type Course } from "@/lib/courses";
import { daysBetween, formatKoreanDate, todayInSeoul } from "@/lib/date";
import { homeCourses } from "@/lib/home-ads";
import { getOpenJobTitles, getOpenJobs, getTodayDeadlineCount, type Job, type JobTitle } from "@/lib/jobs";
import { getCurrentMember, getMemberType } from "@/lib/member";
import { type NoticeSummary, getRecentNotices } from "@/lib/notices";
import { countByRegion, parseRegionParam, regionGroupOfJob } from "@/lib/regions";
import { type SavedJob, getMySavedJobs } from "@/lib/saved-jobs";
import { INSTRUCTOR_COUNT_LABEL, SOURCE_COUNT_LABEL } from "@/lib/site";
import AutoScrollRow from "@/components/auto-scroll-row";
import CountUp from "@/components/count-up";
import JobSearch from "@/components/job-search";
import SaveJobButton from "@/components/save-job-button";
import RegionTabs from "@/components/region-tabs";

/** 홈 공고 표에 보여줄 개수 (마감 가까운 순) */
const HOME_JOB_COUNT = 7;

export default async function HomePage({ searchParams }: PageProps<"/">) {
  // 오늘 날짜와 로그인 상태에 따라 달라지므로, 열 때마다 새로 그린다.
  await connection();
  const today = todayInSeoul();

  // 공고 탭과 같은 규칙: 회원은 기관·지역·마감일까지, 비회원은 제목만 받는다.
  const member = await getCurrentMember();
  const [openJobs, todayDeadlineCount, memberType, courses, recentNotices] = await Promise.all([
    member ? getOpenJobs(today) : getOpenJobTitles(today),
    getTodayDeadlineCount(today),
    getMemberType(),
    homeCourses(today),
    getRecentNotices(),
  ]);
  const params = await searchParams;
  // 지역 탭 (?region=부산): 표만 그 권역으로 줄인다. 위쪽 숫자(지원가능한 공고 N건)는 전체 기준.
  const region = parseRegionParam(params.region);
  const regionJobs = region ? openJobs.filter((job) => regionGroupOfJob(job) === region) : openJobs;
  const homeJobs = regionJobs.slice(0, HOME_JOB_COUNT);
  // 강사 회원: 담아 둔 관심 공고 중 3일 안에 마감되고 아직 '지원했어요'를 안 누른 것 (알림 대신 홈에서 챙겨 줌)
  const savedJobs = member && memberType !== "기관" ? ((await getMySavedJobs(today)) ?? []) : null;
  const urgentSaved = (savedJobs ?? []).filter((j) => {
    const left = daysBetween(today, j.deadline);
    return left >= 0 && left <= URGENT_DAYS && !j.appliedDate;
  });
  // 공고 표의 ☆: 강사 회원은 담은 공고 표시, 비회원은 누르면 로그인, 기관 회원은 별 없음
  const savedIds = savedJobs ? new Set(savedJobs.map((j) => j.jobId)) : null;
  const rowSave = (jobId: string): RowSave | undefined =>
    !member ? { loginNext: "/" } : savedIds ? { saved: savedIds.has(jobId) } : undefined;
  const showStar = !member || savedIds !== null;
  // 회원 탈퇴를 마치고 홈으로 온 경우 (?deleted=1)
  const justDeleted = !member && params.deleted === "1";

  return (
    // data-home: 홈에서만 바탕을 흰색으로 바꾼다 (app/globals.css)
    <div data-home className="flex flex-col">
      {justDeleted && (
        <p role="status" className="mb-6 rounded-card bg-bg px-5 py-4 text-[15px] text-ink">
          회원 탈퇴가 끝났어요. 회원 정보는 모두 지워졌어요. 그동안 이용해 주셔서 감사합니다.
        </p>
      )}

      {/* ① 첫인사: 제목 + 숫자 세 칸(지원가능한 공고 · D-day 공고 · 함께하는 강사님). 제목의 N 은 로고 "잇"의 빨강 */}
      <section className="pt-2 md:pt-6">
        <h1 className="text-[30px] leading-[1.3] font-black tracking-tight md:text-[52px] md:leading-[1.2]">
          오늘 지원가능한
          <br />
          강사공고 <span className="nums text-logo-red">{openJobs.length}</span>건
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-muted md:mt-5 md:text-[18px]">
          부산·울산·경남·경북 교육청, 시·군·구청, 복지관, 대학 평생교육원 등
          <br className="hidden md:block" />{" "}
          <b className="nums font-bold text-brand">{SOURCE_COUNT_LABEL}곳 넘는 곳</b>의 공고를 매일 아침 확인해서 올려요.
        </p>
        <ul className="mt-5 grid grid-cols-3 gap-2 md:mt-8 md:gap-5">
          {[
            { label: "지원가능한 공고", value: openJobs.length, unit: "건", tone: "text-brand" },
            { label: "D-day 공고", value: todayDeadlineCount, unit: "건", tone: "text-accent" },
            // 함께하는 강사 수는 lib/site.ts 의 INSTRUCTOR_COUNT_LABEL
            { label: "함께하는 강사님", value: INSTRUCTOR_COUNT_LABEL, unit: "", tone: "text-ink" },
          ].map((t) => (
            <li key={t.label} className="rounded-card border border-black/[0.06] bg-box px-3 py-4 md:px-7 md:py-7">
              <p className="text-[11px] font-semibold text-muted md:text-[14px]">{t.label}</p>
              <p className={`nums mt-1 text-[26px] leading-none font-black tracking-tight md:mt-2 md:text-[44px] ${t.tone}`}>
                <CountValue value={t.value} />
                {t.unit && <span className="ml-0.5 text-[13px] md:text-[18px]">{t.unit}</span>}
              </p>
            </li>
          ))}
        </ul>
        <div className="mt-5 flex gap-3 md:mt-8">
          <ButtonLink href="/jobs" primary>
            전체 공고 보기
          </ButtonLink>
          {!member && <ButtonLink href="/signup">무료 회원가입</ButtonLink>}
        </div>
      </section>

      {/* ①-0 최근 공지 3개 (공지가 있을 때만). 휴대폰에서 공지사항으로 들어가는 길 */}
      {recentNotices.length > 0 && <RecentNotices notices={recentNotices} today={today} />}

      {/* ①-1 관심 공고 마감 임박 (강사 회원, 해당 공고가 있을 때만) */}
      {urgentSaved.length > 0 && <SavedDeadlineBox jobs={urgentSaved} today={today} />}

      {/* ② 바로가기. PC 에서는 나란히
          비회원: 강사 가입 + 강사섭외 / 강사 회원: 내 프로필 + 내 지원 현황 / 기관 회원: 강사섭외 의뢰 + 내 의뢰
          (회원 종류를 모르면 예전처럼 내 프로필 + 강사섭외) */}
      <div className="mt-5 grid grid-cols-1 gap-3 md:mt-12 md:grid-cols-2 md:gap-6">
        {memberType === "기관" ? (
          <>
            <ShortcutBox href="/request" title="강사가 필요하신가요?" description="학교·기관 강사섭외 의뢰하기" highlight />
            <ShortcutBox href="/account/requests" title="내 의뢰" description="보낸 의뢰와 추천 강사 보기" />
          </>
        ) : (
          <>
            {member ? (
              <ShortcutBox
                href="/account/profile"
                title="섭외받을 프로필을 등록해보세요"
                description="기관 의뢰가 오면 운영자가 골라 전달해 드려요"
                highlight
              />
            ) : (
              <ShortcutBox
                href="/signup"
                title="강사로 활동하고 계신가요?"
                description="무료 가입하면 기관·마감일·지원 방법까지 볼 수 있어요"
                highlight
              />
            )}
            {memberType === "강사" && (
              <ShortcutBox href="/account/applications" title="내 지원 현황" description="담아 둔 관심 공고와 지원·추천 진행 보기" />
            )}
            {memberType !== "강사" && (
              <ShortcutBox href="/request" title="강사가 필요하신가요?" description="학교·기관 강사섭외 의뢰하기" />
            )}
          </>
        )}
      </div>

      {/* ③ 교육과정 */}
      <section aria-labelledby="courses-title" className="mt-8 md:mt-12">
        <SectionHead id="courses-title" title="강사 경력에 더하는 교육과정" href="/certificates" />
        {/* 저절로 천천히 옆으로 흐르는 한 줄 (마우스를 올리거나 누르면 멈춤, 휴대폰은 손으로 밀기도 됨). PC 는 3장씩 보인다 */}
        <AutoScrollRow
          items={courses.map((course, i) => (
            <CourseCard key={i} course={course} />
          ))}
          listClassName="-mr-4 mt-3.5 flex gap-3 overflow-x-auto pr-4 pb-1 md:mr-0 md:mt-5 md:gap-8 md:pr-0 md:pb-0"
          itemClassName="w-60 shrink-0 snap-start md:w-[calc((100%-4rem)/3)]"
        />
      </section>

      {/* ④ 공고 표 (마감 가까운 순) */}
      <section aria-label="마감이 가까운 공고" className="mt-9 md:mt-16">
        {/* 검색칸: 홈은 7건만 보여주므로, 검색하면 공고 화면(/jobs)으로 가서 결과를 모두 보여준다. 고른 지역은 같이 넘긴다. */}
        <div className="mb-3 md:mb-4">
          <JobSearch query="" basePath="/jobs" keepParams={region ? { region } : {}} surface="gray" />
        </div>
        <div className="mb-4 md:mb-6">
          <RegionTabs active={region} counts={countByRegion(openJobs)} total={openJobs.length} basePath="/" />
        </div>
        <JobTableHead isMember={member !== null} withStar={showStar} />
        {homeJobs.length === 0 ? (
          <p className="border-b border-line py-8 text-center text-sm text-muted">
            {region ? `지금 ${region} 지역에는 지원할 수 있는 공고가 없습니다.` : "지금은 지원할 수 있는 공고가 없습니다."}
          </p>
        ) : (
          <ul>
            {homeJobs.map((job) => (
              <li key={job.id}>
                <JobRow job={job} today={today} save={rowSave(job.id)} />
              </li>
            ))}
          </ul>
        )}

        {/* PC: 가운데 둥근 버튼 / 휴대폰: 꽉 찬 버튼 두 개 */}
        <div className="mt-7 hidden justify-center md:flex">
          <Link
            href={region ? `/jobs?region=${region}` : "/jobs"}
            className="nums flex h-[52px] items-center rounded-badge bg-bg px-7 text-[16px] font-bold transition-colors hover:bg-line"
          >
            {region ? `${region} ` : ""}공고 {regionJobs.length}건 모두 보기 →
          </Link>
        </div>
        <div className="mt-5 flex flex-col gap-2 md:hidden">
          <ButtonLink href={region ? `/jobs?region=${region}` : "/jobs"} primary>
            <span className="nums">
              {region ? `${region} ` : ""}공고 {regionJobs.length}건 모두 보기
            </span>
          </ButtonLink>
          {!member && <ButtonLink href="/signup">무료 회원가입</ButtonLink>}
        </div>
      </section>
    </div>
  );
}


/** 홈 바로가기 상자. highlight 는 옅은 남색 바탕(주요 바로가기), 아니면 흰 바탕에 테두리. wide 는 PC 에서 두 칸을 다 쓴다. */
/** 홈 · 관심 공고 마감 임박 상자. 마감 가까운 3건까지 보여 주고, 나머지는 관심 공고 탭으로 */
function SavedDeadlineBox({ jobs, today }: { jobs: SavedJob[]; today: string }) {
  const shown = jobs.slice(0, 3);
  return (
    <section aria-labelledby="saved-deadline-title" className="mt-5 rounded-card border border-accent/30 bg-accent/5 px-5 py-[18px] md:mt-12 md:px-8 md:py-7">
      <h2 id="saved-deadline-title" className="text-[16px] font-bold tracking-tight text-ink md:text-[20px]">
        관심 공고 중 <span className="nums text-accent">{jobs.length}</span>건이 곧 마감돼요
      </h2>
      <ul className="mt-3 flex flex-col gap-2 md:mt-4">
        {shown.map((j) => {
          const left = daysBetween(today, j.deadline);
          return (
            <li key={j.jobId}>
              <Link href={`/jobs/${j.jobId}`} className="group flex items-center gap-2.5 rounded-control bg-white px-4 py-3">
                <span className="nums shrink-0 rounded-badge bg-accent px-2 py-0.5 text-[11px] font-semibold text-white">
                  {left === 0 ? "D-day" : `D-${left}`}
                </span>
                <span className="min-w-0 flex-1 truncate text-[14px] font-semibold text-ink group-hover:text-brand md:text-[15px]">{j.title}</span>
              </Link>
            </li>
          );
        })}
      </ul>
      <Link href="/account/applications" className="mt-3 inline-block text-[14px] font-semibold text-accent hover:underline md:mt-4">
        {jobs.length > shown.length ? `${jobs.length - shown.length}건 더 · ` : ""}관심 공고 보기 →
      </Link>
    </section>
  );
}

function ShortcutBox({
  href,
  title,
  description,
  highlight,
  wide,
}: {
  href: string;
  title: string;
  description: string;
  highlight?: boolean;
  wide?: boolean;
}) {
  return (
    <Link
      href={href}
      className={`group flex items-center justify-between gap-4 rounded-card px-5 py-[18px] transition-colors md:px-8 md:py-7 ${
        highlight ? "border border-transparent bg-brand/8 hover:border-brand" : "border border-line hover:border-brand"
      } ${wide ? "md:col-span-2" : ""}`}
    >
      <div>
        <p className={`text-[16px] font-bold tracking-tight md:text-[20px] ${highlight ? "text-brand" : ""}`}>{title}</p>
        <p className="mt-0.5 text-[12px] text-muted md:mt-1.5 md:text-[15px]">{description}</p>
      </div>
      <Arrow />
    </Link>
  );
}

function SectionHead({ id, title, href }: { id: string; title: string; href: string }) {
  return (
    <div className="flex items-end justify-between">
      <h2 id={id} className="text-[20px] font-black tracking-tight md:text-[26px]">
        {title}
      </h2>
      <Link href={href} className="text-[13px] font-bold text-muted transition-colors hover:text-ink md:text-[15px]">
        전체 보기 →
      </Link>
    </div>
  );
}

/** 과정 이미지가 없을 때 쓰는 상자: 바탕은 투명(옅은 테두리만), 글자·아이콘 색만 다르다 */
const TONE_CLASS: Record<Course["tone"], string> = {
  brand: "border border-black/[0.06] text-brand",
  accent: "border border-black/[0.06] text-accent",
  ok: "border border-black/[0.06] text-ok",
};

function CourseCard({ course }: { course: Course }) {
  // 과정 이름이 없으면 광고 모집 자리: 누르면 운영 이메일로 광고 문의
  const isAdSlot = !course.name;
  // 소개 화면이 있으면 그 화면으로, 없으면 신청 주소로 바로 간다
  const href = isAdSlot
    ? AD_INQUIRY_HREF
    : course.slug && course.detail
      ? `/courses/${course.slug}`
      : (course.href ?? "/certificates");
  // 다른 사이트(신청폼 등)는 새 창으로 열어 강사잇다 화면이 그대로 남게 한다
  const external = href.startsWith("http");
  // 지난 교육: 카드는 남기되 그림은 흐리게. 소개 화면이 없으면 누르지 못하게 (신청이 끝났으므로)
  const ended = !isAdSlot && course.ended;
  const Box = ended && external ? "div" : "a";

  return (
    <Box
      {...(Box === "div" ? {} : { href, ...(external ? { target: "_blank", rel: "noopener noreferrer" } : {}) })}
      className="group flex flex-col gap-2.5 md:gap-3.5"
    >
      <div
        className={`relative flex h-[140px] flex-col items-center justify-center gap-2 overflow-hidden rounded-[14px] md:h-[210px] md:rounded-[16px] ${TONE_CLASS[course.tone]}`}
      >
        {course.image ? (
          <Image
            src={course.image}
            alt=""
            fill
            sizes="(min-width: 768px) 340px, 240px"
            // 광고 관리에서 올린 사진(Supabase 저장소)은 그대로 띄운다
            unoptimized={course.image.startsWith("http")}
            className={`object-cover transition-transform duration-300 ${ended ? "opacity-45 grayscale" : "group-hover:scale-[1.03]"}`}
          />
        ) : (
          <>
            <MedalIcon />
            <span className="text-[12px] font-bold md:text-[13px]">{isAdSlot ? "이 자리에 과정을 소개하세요" : "과정 대표 이미지"}</span>
          </>
        )}
        {ended && (
          <span className="absolute top-2.5 left-2.5 rounded-badge bg-ink/80 px-2.5 py-1 text-[11px] font-bold text-white md:top-3.5 md:left-3.5 md:text-[13px]">
            지난 교육
          </span>
        )}
      </div>
      <p className={`truncate text-[16px] leading-snug font-bold md:text-[19px] ${ended ? "text-muted" : "text-ink group-hover:text-brand"}`}>
        {isAdSlot ? "교육 광고 모집합니다" : course.name}
      </p>
      <p className={`-mt-1.5 text-[12px] font-medium md:-mt-2 md:text-[14px] ${ended ? "text-muted" : "text-brand"}`}>
        {isAdSlot ? "광고 문의하기 →" : ended ? (course.endedText ?? "지난 교육") : course.provider}
      </p>
    </Box>
  );
}

/** 공고 표 머리줄. PC 회원은 칸 이름 네 개, 그 밖에는 '마감일 순' 한 줄. */
/** 공고 표 줄 끝의 ☆. 강사 회원: 담기/빼기, 비회원: 로그인하러 가기 */
type RowSave = { saved: boolean } | { loginNext: string };

function JobTableHead({ isMember, withStar }: { isMember: boolean; withStar: boolean }) {
  // ☆ 칸만큼 오른쪽을 비워 아래 줄의 칸과 맞춘다
  const base = `border-b-2 border-ink pb-2.5 text-[13px] font-bold text-[#4E5968] md:py-3.5 md:text-[14px] ${withStar ? "md:pr-11" : ""}`;

  if (!isMember) {
    return (
      <div className={`${base} flex items-center justify-between gap-3`}>
        <span>마감일 순</span>
        <span className="flex items-center gap-1.5 font-medium text-muted">
          <LockIcon />
          기관·지역·마감일은 회원만 볼 수 있어요
        </span>
      </div>
    );
  }

  return (
    <>
      <div className={`${base} md:hidden`}>마감일 순</div>
      <div className={`${base} hidden gap-6 md:grid ${ROW_COLUMNS}`}>
        <span>남은 날</span>
        <span>공고</span>
        <span>지역</span>
        <span>마감일</span>
      </div>
    </>
  );
}

const ROW_COLUMNS = "md:grid-cols-[120px_minmax(0,1fr)_200px_180px]";

/** 남은 날 글자 색: 당일(D-day)은 주황, 마감임박은 진하게, 그 뒤는 옅게 */
function dayClass(daysLeft: number): string {
  if (daysLeft === 0) return "text-accent";
  if (daysLeft <= URGENT_DAYS) return "text-ink";
  return "text-[#B0B8C1]";
}

/** 공고 표 한 줄. save 가 있으면 줄 끝에 ☆ (링크 바깥에 두어, 별을 눌러도 공고로 넘어가지 않게) */
function JobRow({ job, today, save }: { job: Job | JobTitle; today: string; save?: RowSave }) {
  return (
    <div className="flex items-center border-b border-line">
      <JobRowLink job={job} today={today} />
      {save && (
        <div className="shrink-0 pl-1">
          {"loginNext" in save ? (
            <SaveJobButton jobId={job.id} saved={false} size="small" loginNext={save.loginNext} />
          ) : (
            <SaveJobButton jobId={job.id} saved={save.saved} size="small" />
          )}
        </div>
      )}
    </div>
  );
}

function JobRowLink({ job, today }: { job: Job | JobTitle; today: string }) {
  const summary = "deadline" in job ? job : null;
  const rowClass = "group flex min-w-0 flex-1 gap-4 py-[18px] md:gap-6 md:py-[22px]";

  // 비회원: 제목만
  if (!summary) {
    return (
      <Link href={`/jobs/${job.id}`} className={rowClass}>
        <span className="text-[16px] leading-snug font-bold group-hover:text-brand md:text-[18px]">{job.title}</span>
      </Link>
    );
  }

  const daysLeft = daysBetween(today, summary.deadline);
  const [month, day] = summary.deadline.slice(5).split("-").map(Number);

  return (
    <Link href={`/jobs/${job.id}`} className={`${rowClass} md:grid md:items-center ${ROW_COLUMNS}`}>
      <span
        className={`nums w-[66px] shrink-0 pt-px text-[20px] font-black tracking-tight whitespace-nowrap md:w-auto md:pt-0 md:text-[28px] ${dayClass(daysLeft)}`}
      >
        {daysLeft === 0 ? "D-day" : `D-${daysLeft}`}
      </span>
      <div className="flex min-w-0 flex-col gap-1">
        <span className="text-[16px] leading-snug font-bold group-hover:text-brand md:text-[18px]">{summary.title}</span>
        {/* 휴대폰은 기관·지역·마감일을 한 줄로, PC 는 기관만 (지역·마감일은 옆 칸) */}
        <span className="nums text-[12px] text-muted md:hidden">
          {summary.organization} · {summary.region} · {month}/{day}
        </span>
        <span className="hidden text-[14px] text-muted md:block">{summary.organization}</span>
      </div>
      <span className="hidden text-[15px] text-[#4E5968] md:block">{summary.region}</span>
      <span className="nums hidden text-[15px] text-[#4E5968] md:block">{formatKoreanDate(summary.deadline)}</span>
    </Link>
  );
}

function ButtonLink({ href, primary, children }: { href: string; primary?: boolean; children: ReactNode }) {
  return (
    <Link
      href={href}
      className={`flex h-14 items-center justify-center rounded-control px-8 text-[16px] font-bold transition-colors md:text-[17px] ${
        primary ? "bg-brand text-white hover:bg-brand/90" : "border border-[#D1D6DB] bg-white text-ink hover:bg-bg"
      }`}
    >
      {children}
    </Link>
  );
}

function Arrow() {
  return (
    <span aria-hidden="true" className="text-xl text-muted transition-colors group-hover:text-brand">
      →
    </span>
  );
}

function MedalIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-8 w-8 md:h-10 md:w-10"
      aria-hidden="true"
    >
      <circle cx="12" cy="9" r="6" />
      <path d="M9 14.5 8 22l4-2 4 2-1-7.5" />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-3.5 w-3.5 shrink-0"
      aria-hidden="true"
    >
      <rect x="4" y="10.5" width="16" height="10.5" rx="2.5" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

/** 홈 · 최근 공지 칸. 위에 [공지] 공지사항 ··· 전체 ›, 아래에 공지 제목 + 올린 날짜 (최대 3줄). */
function RecentNotices({ notices, today }: { notices: NoticeSummary[]; today: string }) {
  return (
    <section aria-labelledby="home-notices-title" className="mt-5 rounded-card bg-bg px-4 pt-2 pb-1.5 md:mt-8 md:px-5">
      <div className="flex items-center justify-between gap-2">
        <h2 id="home-notices-title" className="flex items-center gap-1.5 py-1.5">
          {/* 눈에 띄게 주황(로고 "잇") 바탕에 흰 글씨 */}
          <span className="rounded-badge bg-accent px-2.5 py-1 text-[13px] leading-none font-bold text-white">공지</span>
          <span className="text-[15px] font-bold tracking-tight text-ink md:text-[16px]">공지사항</span>
        </h2>
        <Link href="/notices" className="shrink-0 py-2 pl-2 text-[13px] font-semibold text-muted hover:text-ink">
          전체 ›
        </Link>
      </div>
      <ul>
        {notices.map((n) => (
          <li key={n.id} className="border-t border-line first:border-t-0">
            <Link href={`/notices/${n.id}`} className="group flex items-center gap-2.5 py-2.5">
              <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-accent" />
              <span className="min-w-0 flex-1 truncate text-[14px] font-semibold text-ink group-hover:underline md:text-[15px]">{n.title}</span>
              <span className="nums shrink-0 text-[12px] text-muted md:text-[13px]">{shortDate(n.createdDate, today)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** 공지 날짜 짧게: 올해면 "12.01", 다른 해면 "2025.12.01" */
function shortDate(date: string, today: string): string {
  const [y, m, d] = date.split("-");
  return y === today.slice(0, 4) ? `${m}.${d}` : `${y}.${m}.${d}`;
}

/**
 * 홈 첫 화면 숫자 칸의 숫자: 0 부터 올라간다 (components/count-up.tsx).
 * "700+" 처럼 글자가 섞인 값은 숫자 부분만 올라가고 뒤 글자는 그대로. 숫자로 시작하지 않으면 그대로 보여 준다.
 */
function CountValue({ value }: { value: number | string }) {
  if (typeof value === "number") return <CountUp value={value} />;
  const m = value.match(/^([\d,]+)(.*)$/);
  return m ? <CountUp value={Number(m[1].replace(/,/g, ""))} suffix={m[2]} /> : <>{value}</>;
}
