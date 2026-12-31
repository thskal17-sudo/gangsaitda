import Link from "next/link";
import type { ReactNode } from "react";
import CountUp from "@/components/count-up";
import JobSearch from "@/components/job-search";
import { INSTRUCTOR_COUNT_LABEL, POPULAR_KEYWORDS, SOURCE_COUNT_LABEL } from "@/lib/site";

/**
 * 홈 첫 화면 윗부분 (2027-01 새 디자인):
 *   다음 달 강의 일정, 아직 비어 있나요?       ← '비어 있나요?'만 주황
 *   부산·울산·경남·경북 700곳 넘는 곳의 강사공고를 매일 아침 모아요
 *   [ 강의 분야, 기관, 지역으로 찾기        🔍 검색 ]
 *   인기 키워드  #늘봄학교 #코딩 #노인복지관 …   ← 누르면 그 말로 공고 검색 (lib/site.ts 의 POPULAR_KEYWORDS)
 *   ┌ 남색 판 ─────────────────────────────┐
 *   │ [448건]        [90건]        [780+]   │  ← 숫자는 0 부터 올라간다 (components/count-up.tsx)
 *   │ 지원가능한 공고 ›  오늘 마감 D-day ›  함께하는 강사님 › │
 *   └──────────────────────────────────────┘
 */
export default function HomeHero({
  openCount,
  todayDeadlineCount,
  isMember,
}: {
  /** 마감 전 공고 수 */
  openCount: number;
  /** 오늘 마감인 공고 수 */
  todayDeadlineCount: number;
  /** 로그인했는지 (함께하는 강사님 칸: 비회원은 회원가입, 회원은 채용정보로) */
  isMember: boolean;
}) {
  return (
    <section className="pt-1 md:pt-4">
      {/* 옅은 남색 바탕 판. 모서리에 큰 동그라미 장식 */}
      <div className="relative overflow-hidden rounded-[24px] bg-gradient-to-b from-[#F3F6FC] to-[#EAF0FA] px-5 pt-9 pb-24 text-center md:rounded-[32px] md:px-10 md:pt-14 md:pb-32">
        <span aria-hidden="true" className="absolute -top-16 -right-16 size-48 rounded-full bg-white/60 md:-top-24 md:-right-10 md:size-72" />
        <span aria-hidden="true" className="absolute -bottom-20 -left-14 size-40 rounded-full bg-brand/[0.04] md:size-64" />

        <div className="relative">
          <h1 className="text-[26px] leading-[1.35] font-black tracking-tight text-balance md:text-[42px] md:leading-[1.25]">
            다음 달 강의 일정, 아직 <span className="text-accent">비어 있나요?</span>
          </h1>
          <p className="mt-3 text-[14px] leading-relaxed text-muted text-balance md:mt-4 md:text-[17px]">
            부산·울산·경남·경북 <b className="nums font-bold whitespace-nowrap text-brand">{SOURCE_COUNT_LABEL}곳 넘는 곳</b>의 강사공고를 매일 아침 모아요
          </p>

          <div className="mx-auto mt-6 max-w-[640px] text-left shadow-[0_8px_24px_rgba(23,48,114,0.08)] md:mt-8 rounded-control">
            <JobSearch query="" basePath="/jobs" placeholder="강의 분야, 기관, 지역 찾기" />
          </div>

          <Keywords />
        </div>
      </div>

      {/* 남색 숫자 판: 위 판 아래쪽에 겹쳐 올린다 */}
      <div className="relative z-10 mx-auto -mt-16 w-[calc(100%-16px)] rounded-[20px] bg-brand px-3 py-4 shadow-[0_16px_40px_rgba(23,48,114,0.25)] md:-mt-20 md:w-[calc(100%-64px)] md:rounded-[24px] md:px-8 md:py-7">
        <ul className="grid grid-cols-3 gap-2 md:gap-6">
          <Stat href="/jobs" label="지원가능한 공고" tone="text-brand">
            <CountUp value={openCount} />
            <Unit>건</Unit>
          </Stat>
          <Stat href="/jobs" label="오늘 마감 D-day" tone="text-accent">
            <CountUp value={todayDeadlineCount} />
            <Unit>건</Unit>
          </Stat>
          <Stat href={isMember ? "/jobs" : "/signup"} label="함께하는 강사님" tone="text-ink">
            <InstructorCount />
          </Stat>
        </ul>
      </div>
    </section>
  );
}

/** 인기 키워드: 누르면 /jobs?q=키워드. 휴대폰은 옆으로 밀어 보고, PC 는 한 줄 가운데 */
function Keywords() {
  if (POPULAR_KEYWORDS.length === 0) return null;
  return (
    <div className="mt-4 flex items-center gap-2 md:mt-5 md:justify-center md:gap-3">
      <span className="shrink-0 text-[12px] font-bold text-ink md:text-[13px]">인기 키워드</span>
      <ul className="-mr-5 flex gap-1.5 overflow-x-auto pr-5 [scrollbar-width:none] md:mr-0 md:flex-wrap md:justify-center md:overflow-visible md:pr-0 [&::-webkit-scrollbar]:hidden">
        {POPULAR_KEYWORDS.map((word) => (
          <li key={word} className="shrink-0">
            <Link
              href={`/jobs?q=${encodeURIComponent(word)}`}
              className="flex h-8 items-center rounded-badge border border-black/[0.06] bg-white px-3 text-[13px] font-semibold text-[#4E5968] transition-colors hover:border-brand/30 hover:text-brand"
            >
              #{word}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** 숫자 칸 하나: 흰 상자 안에 숫자, 아래에 이름 + › (칸 전체가 링크) */
function Stat({ href, label, tone, children }: { href: string; label: string; tone: string; children: ReactNode }) {
  return (
    <li>
      <Link href={href} className="group flex flex-col items-center gap-2 md:gap-3">
        <span
          className={`nums flex h-14 w-full items-center justify-center rounded-[12px] bg-white text-[24px] leading-none font-black tracking-tight transition-transform group-hover:-translate-y-0.5 md:h-[88px] md:rounded-[16px] md:text-[40px] ${tone}`}
        >
          <span>{children}</span>
        </span>
        <span className="text-[12px] font-semibold whitespace-nowrap text-white/85 group-hover:text-white md:text-[15px]">
          {label} <span aria-hidden="true">›</span>
        </span>
      </Link>
    </li>
  );
}

function Unit({ children }: { children: ReactNode }) {
  return <span className="ml-0.5 text-[12px] md:text-[17px]">{children}</span>;
}

/** "780+" → 780 까지 올라가고 "+" 는 그대로. 숫자로 시작하지 않으면 그대로 */
function InstructorCount() {
  const m = INSTRUCTOR_COUNT_LABEL.match(/^([\d,]+)(.*)$/);
  return m ? <CountUp value={Number(m[1].replace(/,/g, ""))} suffix={m[2]} /> : <>{INSTRUCTOR_COUNT_LABEL}</>;
}
