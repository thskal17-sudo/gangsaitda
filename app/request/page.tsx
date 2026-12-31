import type { Metadata } from "next";
import Link from "next/link";
import { MembersOnlyNotice } from "@/components/job-detail";
import MemberTypeNotice from "@/components/member-type-notice";
import { getCurrentMember, getMemberType } from "@/lib/member";
import DirectPostingForm from "./direct-form";
import RequestForm from "./request-form";

export const metadata: Metadata = { title: "강사섭외" };

/**
 * 강사섭외 의뢰서. 학교·기관 담당자가 **기관 담당자로 회원가입한 뒤** 보낸다.
 * 비회원에게는 의뢰서 대신 가입·로그인 안내를 보여주고, 가입·로그인하면 이 화면으로 돌아온다.
 * 강사 회원에게는 의뢰서 대신 '기관 담당자 전용' 안내를 보여준다.
 * 활용설명서(/guide) 칸은 모두에게 보이지만, 설명서 자체는 기관 담당자 회원만 연다.
 *
 * 강사를 구하는 길 두 가지를 고른다 (?type=direct 면 공고만 올리기):
 *   - 강사잇다에 맡기기 (의뢰): 의뢰서만 보내면 강사잇다가 공고를 올려 모집한다.
 *   - 공고만 올리기: 기관이 공고만 써서 올린다 → 운영자 승인 뒤 게시 → 강사가 강사잇다에서 지원 → 기관이 내 의뢰에서 지원자 확인.
 */
export default async function RequestPage({ searchParams }: PageProps<"/request">) {
  const member = await getCurrentMember();
  const memberType = await getMemberType();
  const direct = (await searchParams).type === "direct";

  return (
    <section className="mx-auto w-full max-w-[560px] lg:max-w-none">
      <h1 className="text-[26px] font-bold leading-snug tracking-tight md:text-[30px]">강사섭외</h1>
      <p className="mt-1.5 text-[15px] leading-relaxed text-muted">강사가 필요한 학교·기관은 두 가지 방법 중에 골라 주세요.</p>

      <div className="mt-6 grid gap-7 lg:mt-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)] lg:gap-14">
        {/* 왼쪽: 한 줄 소개 · 진행 순서 · 방법 고르기 · 활용설명서 (큰 화면에서는 따라 내려온다) */}
        <div className="lg:sticky lg:top-24 lg:self-start">
          <h2 className="text-[24px] font-bold leading-[1.35] tracking-tight text-ink md:text-[28px]">
            의뢰서 한 장이면
            <br />
            강사 찾기는 <span className="text-accent">강사잇다</span>가
          </h2>
          <ol className="mt-6 flex flex-col gap-5">
            {STEPS.map((step, i) => (
              <li key={step.title} className="flex items-start gap-3.5">
                <span className="nums flex h-8 w-8 shrink-0 items-center justify-center rounded-badge bg-brand text-[14px] font-bold text-white">
                  {i + 1}
                </span>
                <span className="min-w-0">
                  <span className="block text-[16px] font-bold tracking-tight text-ink">{step.title}</span>
                  <span className="mt-0.5 block text-[14px] leading-snug text-muted">{step.description}</span>
                </span>
              </li>
            ))}
          </ol>
          {/* 강사를 구하는 길 두 가지 (PC 에서는 위아래로) */}
          <div className="mt-7 grid grid-cols-2 gap-2.5 lg:grid-cols-1" role="tablist" aria-label="강사 구하는 방법">
            <WayTab href="/request" active={!direct} title="강사잇다에 맡기기" description="의뢰서만 보내면 강사잇다가 공고를 올려 모집해 드려요" />
            <WayTab
              href="/request?type=direct"
              active={direct}
              title="공고만 올리기"
              description="공고를 쓰면 확인 뒤 채용정보에 올려요. 지원자는 내 의뢰에서 봐요"
            />
          </div>
          {/* 활용설명서: 기관 담당자 회원만 본다 (/guide). 나머지에게는 가입하면 볼 수 있다는 안내 */}
          <Link
            href="/guide"
            className="group mt-2.5 flex items-center gap-4 rounded-card bg-white p-5 transition-transform duration-150 active:scale-[0.98]"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-control bg-brand/10 text-brand">
              <BookIcon />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[16px] font-bold tracking-tight text-ink">강사잇다 활용설명서</span>
              <span className="mt-0.5 block text-[13px] text-muted">
                {memberType === "기관" ? "의뢰부터 강사 고르기, 확정까지 순서대로" : "기관 담당자 회원만 볼 수 있어요"}
              </span>
            </span>
            <span className="shrink-0 text-sm font-semibold text-brand group-hover:underline">보기</span>
          </Link>
        </div>

        {/* 오른쪽: 의뢰서(또는 공고) */}
        <div className="min-w-0">
          <div>
            {member && memberType === "강사" ? (
              <MemberTypeNotice need="기관" />
            ) : member ? (
              direct ? (
                <DirectPostingForm />
              ) : (
                <RequestForm />
              )
            ) : (
              <MembersOnlyNotice
                next={direct ? "/request?type=direct" : "/request"}
                title={direct ? "모집 공고는 회원만 올릴 수 있어요" : "의뢰서는 회원만 쓸 수 있어요"}
                description={
                  direct ? "가입하거나 로그인하면 모집 공고를 바로 쓸 수 있습니다." : "가입하거나 로그인하면 의뢰서를 바로 쓸 수 있습니다."
                }
                cta={direct ? "기관 담당자로 가입하고 공고 올리기" : "기관 담당자로 가입하고 의뢰하기"}
              />
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

/** 왼쪽 진행 순서 (운영자 추천은 내세우지 않는다) */
const STEPS = [
  { title: "의뢰서 보내기", description: "필요한 분야·일정·대상을 적어 주세요" },
  { title: "공고 올리고 지원 받기", description: "강사잇다가 공고를 올려 강사님 지원을 받아요" },
  { title: "강사 확정", description: "마음에 드는 강사를 고르면 연락처를 알려 드려요" },
];

/** 강사 구하는 방법 고르기 (탭처럼 보이는 링크) */
function WayTab({ href, active, title, description }: { href: string; active: boolean; title: string; description: string }) {
  return (
    <Link
      href={href}
      role="tab"
      aria-selected={active}
      scroll={false}
      className={`flex flex-col rounded-card border-2 px-4 py-3.5 transition-colors md:px-5 md:py-4 ${
        active ? "border-brand bg-[#F4F6FB]" : "border-transparent bg-white hover:border-line"
      }`}
    >
      <span className={`text-[16px] font-bold tracking-tight ${active ? "text-brand" : "text-ink"}`}>{title}</span>
      <span className="mt-1 text-[13px] leading-snug text-muted">{description}</span>
    </Link>
  );
}

function BookIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z" />
      <path d="M4 20.5V5.5M8 7h8M8 11h6" />
    </svg>
  );
}
