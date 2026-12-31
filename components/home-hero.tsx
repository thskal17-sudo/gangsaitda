import Link from "next/link";
import type { ReactNode } from "react";
import AutoScrollRow from "@/components/auto-scroll-row";
import CountUp from "@/components/count-up";
import JobSearch from "@/components/job-search";
import { INSTRUCTOR_COUNT_LABEL, POPULAR_KEYWORDS, SOURCE_COUNT_LABEL } from "@/lib/site";

/**
 * 홈 첫 화면 윗부분 (2027-01 새 디자인):
 *   다음 달 강의 일정, 아직 비어 있나요?       ← '비어 있나요?'만 주황
 *   교육청부터 작은 복지관까지 700곳 넘는 곳을 매일 아침 확인해요.
 *   [ 강의 분야, 기관, 지역으로 찾기        🔍 검색 ]
 *   인기 키워드  #늘봄학교 #코딩 #노인복지관 …   ← 천천히 옆으로 흐른다. 누르면 그 말로 공고 검색 (lib/site.ts 의 POPULAR_KEYWORDS)
 *   [지원가능한 공고 448건] [D-day 공고 90건] [함께하는 강사님 780+]   ← 옅은 베이지 칸, 숫자는 0 부터 올라간다 (components/count-up.tsx)
 */
export default function HomeHero({
  openCount,
  todayDeadlineCount,
}: {
  /** 마감 전 공고 수 */
  openCount: number;
  /** 오늘 마감인 공고 수 */
  todayDeadlineCount: number;
}) {
  return (
    <section className="isolate pt-1 md:pt-4">
      {/* 옅은 남색 빛이 맨 위(로고·메뉴 띠 뒤)부터 퍼져 흰 바탕으로 자연스럽게 사라진다 (화면 양 끝까지, 테두리 없음).
          위쪽 띠는 맨 위에 있을 때 투명해져 그라데이션이 이어져 보인다 (app/globals.css 의 .site-header) */}
      <div className="relative px-1 pt-9 pb-8 text-center md:px-10 md:pt-14 md:pb-12">
        <span
          aria-hidden="true"
          data-hero-gradient
          className="pointer-events-none absolute -top-20 bottom-0 left-1/2 -z-10 w-screen -translate-x-1/2 bg-[radial-gradient(110%_85%_at_50%_0%,#E4ECFA_0%,#F1F5FC_45%,#FFFFFF_100%)] md:-top-30 md:bg-[radial-gradient(60%_90%_at_50%_0%,#E4ECFA_0%,#F1F5FC_50%,#FFFFFF_100%)]"
        />

        <div>
          <h1 className="text-[26px] leading-[1.35] font-black tracking-tight text-balance md:text-[42px] md:leading-[1.25]">
            다음 달 강의 일정, 아직 <span className="text-accent">비어 있나요?</span>
          </h1>
          <p className="mt-3 text-[14px] leading-relaxed text-muted text-balance md:mt-4 md:text-[17px]">
            교육청부터 작은 복지관까지 <b className="nums font-bold whitespace-nowrap text-brand">{SOURCE_COUNT_LABEL}곳 넘는 곳</b>을 매일 아침 확인해요.
          </p>

          <div className="mx-auto mt-6 max-w-[640px] text-left shadow-[0_8px_24px_rgba(23,48,114,0.08)] md:mt-8 rounded-control">
            <JobSearch query="" basePath="/jobs" placeholder="강의 분야, 기관, 지역 찾기" />
          </div>

          <Keywords />
        </div>
      </div>

      {/* 숫자 세 칸 (예전 모양: 옅은 베이지 칸, 왼쪽 위 이름 + 큰 숫자). 숫자는 0 부터 올라간다 */}
      <ul className="mt-4 grid grid-cols-3 gap-2 md:mt-6 md:gap-5">
        <Stat label="지원가능한 공고" tone="text-brand">
          <CountUp value={openCount} />
          <Unit>건</Unit>
        </Stat>
        <Stat label="D-day 공고" tone="text-accent">
          <CountUp value={todayDeadlineCount} />
          <Unit>건</Unit>
        </Stat>
        <Stat label="함께하는 강사님" tone="text-ink">
          <InstructorCount />
        </Stat>
      </ul>
    </section>
  );
}

/**
 * 인기 키워드: 누르면 /jobs?q=키워드. '강사잇다 레터'처럼 저절로 천천히 옆으로 흐른다 (components/auto-scroll-row.tsx).
 * 마우스를 올리거나 손가락으로 누르면 멈추고, 양 끝은 흐리게 사라진다. 검색칸과 같은 너비.
 */
function Keywords() {
  if (POPULAR_KEYWORDS.length === 0) return null;
  return (
    <div className="mx-auto mt-4 flex max-w-[640px] items-center gap-2 md:mt-5 md:gap-3">
      <span className="shrink-0 text-[12px] font-bold text-ink md:text-[13px]">인기 키워드</span>
      <AutoScrollRow
        listClassName="flex min-w-0 flex-1 gap-1.5 overflow-x-auto py-0.5 [mask-image:linear-gradient(to_right,transparent,black_16px,black_calc(100%-16px),transparent)] md:gap-2"
        itemClassName="shrink-0"
        items={POPULAR_KEYWORDS.map((word) => (
          <Link
            key={word}
            href={`/jobs?q=${encodeURIComponent(word)}`}
            className="flex h-8 items-center rounded-badge border border-black/[0.06] bg-white px-3 text-[13px] font-semibold text-[#4E5968] transition-colors hover:border-brand/30 hover:text-brand"
          >
            #{word}
          </Link>
        ))}
      />
    </div>
  );
}

/** 숫자 칸 하나: 옅은 베이지 칸, 왼쪽 위에 이름, 아래에 큰 숫자 */
function Stat({ label, tone, children }: { label: string; tone: string; children: ReactNode }) {
  return (
    <li className="rounded-card border border-black/[0.06] bg-box px-3 py-4 md:px-7 md:py-7">
      <p className="text-[11px] font-semibold text-muted md:text-[14px]">{label}</p>
      <p className={`nums mt-1 text-[26px] leading-none font-black tracking-tight md:mt-2 md:text-[44px] ${tone}`}>{children}</p>
    </li>
  );
}

function Unit({ children }: { children: ReactNode }) {
  return <span className="ml-0.5 text-[13px] md:text-[18px]">{children}</span>;
}

/** "780+" → 780 까지 올라가고 "+" 는 그대로. 숫자로 시작하지 않으면 그대로 */
function InstructorCount() {
  const m = INSTRUCTOR_COUNT_LABEL.match(/^([\d,]+)(.*)$/);
  return m ? <CountUp value={Number(m[1].replace(/,/g, ""))} suffix={m[2]} /> : <>{INSTRUCTOR_COUNT_LABEL}</>;
}
