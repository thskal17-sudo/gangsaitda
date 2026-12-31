import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import type { ReactNode } from "react";
import { MembersOnlyNotice } from "@/components/job-detail";
import MemberTypeNotice from "@/components/member-type-notice";
import { getCurrentMember, getMemberType } from "@/lib/member";
import { OPERATOR } from "@/lib/site";

export const metadata: Metadata = { title: "강사잇다 활용설명서", robots: { index: false, follow: false } };

/**
 * 기관 담당자 전용 · 강사잇다 활용설명서. 두 가지 방법(강사잇다에 맡기기 / 공고만 올리기) → 강사 고르기 → 확정 → 만족도까지 순서대로 설명한다.
 * 비회원에게는 가입 안내, 강사 회원에게는 '기관 담당자 전용' 안내가 보인다. 내용이 바뀌면 이 파일만 고친다.
 * 휴대폰 '공유 → PDF로 저장'이나 PC '인쇄 → PDF' 로 파일처럼 보관할 수 있다.
 */
export default async function GuidePage() {
  await connection();
  const member = await getCurrentMember();
  const memberType = member ? await getMemberType() : null;

  if (!member) {
    return (
      <section className="mx-auto w-full max-w-[720px]">
        <Heading />
        <div className="mt-5">
          <MembersOnlyNotice
            next="/guide"
            title="기관 담당자 회원만 볼 수 있어요"
            description="기관 담당자로 가입하거나 로그인하면 활용설명서를 바로 볼 수 있습니다."
            cta="기관 담당자로 가입하고 보기"
          />
        </div>
      </section>
    );
  }
  if (memberType === "강사") {
    return (
      <section className="mx-auto w-full max-w-[720px]">
        <Heading />
        <div className="mt-5">
          <MemberTypeNotice need="기관" />
        </div>
      </section>
    );
  }

  return (
    <article className="mx-auto w-full max-w-[720px]">
      <Heading />
      <p className="mt-3 text-[13px] text-muted">
        파일로 두고 싶으면 휴대폰은 <b>공유 → PDF로 저장</b>, PC는 <b>인쇄 → PDF로 저장</b>을 눌러 주세요.
      </p>

      {/* 차례 */}
      <nav aria-label="차례" className="mt-5 rounded-card bg-white p-5 md:p-6">
        <p className="text-[13px] font-bold text-muted">차례</p>
        <ol className="nums mt-2 grid gap-1.5 text-[15px] font-semibold text-brand md:grid-cols-2">
          {SECTIONS.map((s, i) => (
            <li key={s.id}>
              <a href={`#${s.id}`} className="hover:underline">
                {i + 1}. {s.title}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      {/* 1. 두 가지 방법 */}
      <Section id={SECTIONS[0].id} n={1} title={SECTIONS[0].title}>
        <p>
          강사잇다에서 강사를 구하는 방법은 두 가지예요. <b>강사섭외</b> 메뉴 맨 위에서 고르시면 돼요. 어느 쪽이든 강사님은 강사잇다에서 직접 지원하고,
          기관은 <b>내 의뢰</b>에서 지원자 프로필을 보고 골라요.
        </p>
        <div className="mt-1 grid gap-3 md:grid-cols-2">
          {WAYS.map((way) => (
            <div key={way.title} className={`rounded-control border-2 p-4 ${way.tone}`}>
              <p className="text-[17px] font-bold tracking-tight text-ink">{way.title}</p>
              <p className="mt-0.5 text-[13px] font-semibold text-muted">{way.who}</p>
              <ol className="mt-3 flex flex-col gap-2">
                {way.steps.map((step, i) => (
                  <li key={step} className="flex gap-2.5 text-[14px] leading-relaxed">
                    <span className="nums flex h-6 w-6 shrink-0 items-center justify-center rounded-badge bg-white text-[12px] font-bold text-ink">{i + 1}</span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
              <a href={`#${way.section}`} className="mt-3 inline-block text-[14px] font-semibold text-brand hover:underline">
                자세히 보기 ↓
              </a>
            </div>
          ))}
        </div>
        <Tip>
          <b>어느 쪽이 좋을까요?</b> 처음이거나 바쁘시면 <b>강사잇다에 맡기기</b>를 골라 주세요. 공고는 강사잇다가 써 드리고, 지원자가 적으면 강사님 추천도 함께 해 드려요.
          공고 내용이 이미 정해져 있으면 <b>공고만 올리기</b>가 빨라요.
        </Tip>
        <Tip>공고 게시, 지원 접수, 강사 추천, 연락처 전달까지 <b>모두 무료</b>예요. 강사료는 기관과 강사님이 직접 정해요.</Tip>
      </Section>

      {/* 2. 회원가입 */}
      <Section id={SECTIONS[1].id} n={2} title={SECTIONS[1].title}>
        <Steps
          items={[
            <>
              사이트 맨 위(PC) 또는 아래 메뉴(휴대폰)의 <b>회원가입</b>을 눌러요.
            </>,
            <>
              <b>기관 담당자</b>를 고르고, 기관명·담당자 이름·연락처·이메일·비밀번호를 적어요. 가입은 무료예요.
            </>,
            <>
              [필수] 개인정보 동의를 체크해요. 교육·강의 섭외 소식 문자는 [선택]이라 체크하지 않아도 돼요.
            </>,
          ]}
        />
        <Tip>
          실수로 <b>강사</b>로 가입했다면 운영자 이메일({OPERATOR.email})로 알려 주세요. 종류를 바꿔 드려요. 담당자가 바뀌면 새 담당자가 가입한 뒤 알려 주시면 의뢰를 옮겨 드려요.
        </Tip>
      </Section>

      {/* 3. 강사잇다에 맡기기 */}
      <Section id={SECTIONS[2].id} n={3} title={SECTIONS[2].title}>
        <p>의뢰서만 보내 주시면 강사잇다가 모집 공고를 써서 올리고, 지원자를 모아 드려요.</p>
        <Steps
          items={[
            <>
              메뉴의 <b>강사섭외</b> → <b>[강사잇다에 맡기기]</b>에서 의뢰서를 써요. 기관 정보, 담당자, 필요한 분야·과목, 희망 일정은 꼭 적고, 수업 대상·강사 수·예산은 적을 수 있으면
              적어 주세요. 보내면 &lsquo;의뢰를 해주셔서 감사합니다&rsquo; 메일이 가요.
            </>,
            <>
              운영자가 <b>기관 대표번호나 담당자 연락처로 기관을 확인</b>하고, 의뢰 내용으로 모집 공고를 써요.
            </>,
            <>
              <b>&lsquo;모집 공고를 확인해 주세요&rsquo;</b> 메일이 오면 <b>내 의뢰</b>에서 공고 내용을 확인해요.
            </>,
            <>
              괜찮으면 <b>[이대로 올려 주세요]</b>를 눌러요. <b>바로 채용정보에 올라가요.</b> 고칠 곳이 있으면 <b>[고쳐 주세요]</b>에 메모를 적어 보내면, 강사잇다가 고쳐서 다시 확인
              요청을 드려요.
            </>,
            <>
              올라간 뒤 내용을 고치려면 운영자에게 알려 주세요. 강사를 다 구했으면 <b>[모집 마감]</b>을 눌러 공고를 내려요.
            </>,
          ]}
        />
        <Tip>지원자가 적으면 운영자가 의뢰에 맞는 강사님을 찾아 <b>추천</b>도 해 드려요. 추천 강사님도 내 의뢰에 함께 보여요.</Tip>
      </Section>

      {/* 4. 공고만 올리기 */}
      <Section id={SECTIONS[3].id} n={4} title={SECTIONS[3].title}>
        <p>공고 내용이 정해져 있으면 직접 써서 올릴 수 있어요. 운영자가 확인한 뒤 채용정보에 올려요.</p>
        <Steps
          items={[
            <>
              메뉴의 <b>강사섭외</b> → <b>[공고만 올리기]</b>에서 공고 제목·지원 마감일·공고 내용(지원 자격·제출 서류는 선택)과 수업·기관·담당자 정보를 적어요.
            </>,
            <>
              <b>[공고 올리기 (검토 요청)]</b>을 누르면 운영자가 기관과 내용을 확인해요. 승인되면 채용정보에 올라가고 <b>&lsquo;모집 공고가 올라갔어요&rsquo;</b> 메일이 가요.
            </>,
            <>
              고칠 곳이 있으면 <b>&lsquo;모집 공고를 다시 확인해 주세요&rsquo;</b> 메일로 운영자 메모가 가요. <b>내 의뢰</b>에서 고쳐서 다시 내면 돼요.
            </>,
            <>
              강사를 다 구했으면 <b>[모집 마감]</b>을 눌러 공고를 내려요. 올라간 뒤 내용을 고치려면 운영자에게 알려 주세요.
            </>,
          ]}
        />
        <Tip>공고만 올리기는 운영자 추천 없이 공고로만 모집해요. 강사님 추천도 받고 싶으면 <b>강사잇다에 맡기기</b>를 골라 주세요.</Tip>
        <p className="text-[14px] text-muted">
          두 방법 모두 공고에는 기관명·지역·일정이 나오지만 <b>담당자 이름·연락처·이메일은 나오지 않아요.</b> 지원은 강사잇다가 받아서 내 의뢰 화면으로 전달해요.
        </p>
      </Section>

      {/* 5. 강사 고르기 */}
      <Section id={SECTIONS[4].id} n={5} title={SECTIONS[4].title}>
        <p>
          기관 확인이 끝나면 <b>내 의뢰</b>에 공고를 보고 직접 지원한 강사님(「직접 지원」 표시)과, 강사잇다에 맡긴 경우 운영자가 추천한 강사님이 한 목록으로 보여요.
        </p>
        <Steps
          items={[
            <>
              강사님마다 <b>프로필</b>(작성한 내용이나 파일)과 <b>강의계획서</b>를 열어 봐요. 파일은 [내려받기]를 누르면 받아져요.
            </>,
            <>
              마음에 들면 <b>[이 강사님으로 할게요]</b>. 여러 명을 고를 수 있고, 취소도 돼요. 고르면 운영자가 강사님과 일정을 맞춰요.
            </>,
            <>
              마음에 드는 분이 없으면 <b>[다른 강사를 원해요]</b>에 원하는 조건을 한 줄 적어 보내요. 운영자가 새 강사님을 찾아 볼게요.
            </>,
          ]}
        />
        <Tip>강사님 프로필은 의뢰 기관의 검토 용도로만 전달돼요. 다른 곳에 공유하거나 보관하지 말아 주세요.</Tip>
      </Section>

      {/* 6. 확정과 연락처 */}
      <Section id={SECTIONS[5].id} n={6} title={SECTIONS[5].title}>
        <Steps
          items={[
            <>
              운영자가 강사님과 일정·강사료를 맞추는 동안 강사 카드에 <b>「운영자가 일정을 맞추고 있어요」</b>가 보여요.
            </>,
            <>
              섭외가 정해지면 <b>「섭외 확정」</b>으로 바뀌고, 그때부터 강사님 <b>연락처(전화·이메일)</b>가 카드에 보여요. 이후 세부 조율은 강사님과 직접 하시면 돼요.
            </>,
            <>
              이번에 함께하기 어려운 강사님은 「이번엔 함께하기 어려워요」로 표시돼요.
            </>,
          ]}
        />
      </Section>

      {/* 7. 강의 뒤 */}
      <Section id={SECTIONS[6].id} n={7} title={SECTIONS[6].title}>
        <Steps
          items={[
            <>
              강의가 끝나 운영자가 의뢰를 <b>완료</b>로 바꾸면, 내 의뢰에 <b>「강의는 어떠셨나요?」</b> 칸이 생겨요. 별점과 한 줄 의견을 남겨 주세요. 운영자만 보고, 다음 추천에 참고해요.
            </>,
            <>
              완료된 의뢰에서는 개인정보 보호를 위해 강사님 프로필·파일·연락처가 더 이상 보이지 않아요. 다시 봐야 하면 운영자에게 알려 주세요.
            </>,
          ]}
        />
      </Section>

      {/* 8. 자주 묻는 질문 */}
      <Section id={SECTIONS[7].id} n={8} title={SECTIONS[7].title}>
        <dl className="flex flex-col gap-4">
          {FAQ.map((f) => (
            <div key={f.q}>
              <dt className="font-bold text-ink">Q. {f.q}</dt>
              <dd className="mt-1 text-muted">{f.a}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <div className="mt-6 rounded-card bg-brand/8 p-5 text-[15px] leading-relaxed text-ink md:p-6">
        <p className="font-bold">궁금한 점이 있거나 과정이 복잡하게 느껴지면 언제든 문의해 주세요.</p>
        <p className="mt-1">&lsquo;강사잇다에 맡기기&rsquo;로 의뢰서만 보내 주시면 공고 작성부터 강사 프로필 전달까지 운영자가 대신 해 드려요.</p>
        <p className="mt-2">
          운영자 이메일{" "}
          <a href={`mailto:${OPERATOR.email}`} className="font-semibold text-brand hover:underline">
            {OPERATOR.email}
          </a>
          <br />
          <Link href="/request" className="font-semibold text-brand hover:underline">
            강사잇다에 맡기기 →
          </Link>
          <br />
          <Link href="/request?type=direct" className="font-semibold text-brand hover:underline">
            공고만 올리기 →
          </Link>
        </p>
      </div>
    </article>
  );
}

const SECTIONS = [
  { id: "flow", title: "강사를 구하는 두 가지 방법" },
  { id: "signup", title: "기관 담당자로 가입하기" },
  { id: "request", title: "강사잇다에 맡기기" },
  { id: "posting", title: "공고만 올리기" },
  { id: "pick", title: "지원·추천 강사 보고 고르기" },
  { id: "confirm", title: "섭외 확정과 연락처" },
  { id: "after", title: "강의가 끝난 뒤" },
  { id: "faq", title: "자주 묻는 질문" },
] as const;

/** 1장: 두 가지 방법 한눈에 (강사섭외 화면의 두 칸과 같은 이름) */
const WAYS = [
  {
    title: "강사잇다에 맡기기",
    who: "의뢰서만 보내면 강사잇다가 모집해 드려요",
    tone: "border-brand/30 bg-brand/5",
    section: "request",
    steps: [
      "강사섭외에서 의뢰서를 보내요",
      "운영자가 기관을 확인하고 모집 공고를 써요",
      "메일이 오면 내 의뢰에서 [이대로 올려 주세요] → 채용정보에 바로 게시",
      "강사님들이 직접 지원해요 (필요하면 운영자 추천도)",
      "내 의뢰에서 강사님을 고르면 운영자가 섭외를 확정하고 연락처를 알려 드려요",
    ],
  },
  {
    title: "공고만 올리기",
    who: "공고를 직접 쓰면 확인 뒤 올려 드려요",
    tone: "border-accent/30 bg-accent/5",
    section: "posting",
    steps: [
      "강사섭외 → 공고만 올리기에서 공고를 써요",
      "운영자가 기관과 내용을 확인하고 채용정보에 올려요",
      "강사님들이 직접 지원해요",
      "내 의뢰에서 강사님을 고르면 운영자가 섭외를 확정하고 연락처를 알려 드려요",
    ],
  },
];

const FAQ: { q: string; a: ReactNode }[] = [
  { q: "비용이 드나요?", a: "아니요. 의뢰서 작성, 모집 공고 게시, 지원 접수, 강사 추천, 연락처 전달까지 모두 무료예요. 강사료는 기관과 강사님이 직접 정해요." },
  {
    q: "두 방법 중 무엇을 골라야 할지 모르겠어요.",
    a: "처음이시거나 바쁘시면 '강사잇다에 맡기기'를 골라 주세요. 공고를 대신 써 드리고 추천도 함께 해 드려요. 공고 내용이 이미 정해져 있으면 '공고만 올리기'가 빨라요.",
  },
  { q: "공고는 언제 올라가나요?", a: "기관 확인이 끝나면 보통 며칠 안에 올라가요. 강사잇다에 맡긴 경우에는 확인 요청 메일을 받고 [이대로 올려 주세요]를 누르는 순간 바로 올라가요. 일정이 급하면 의뢰서나 공고에 적어 주세요." },
  { q: "담당자 연락처가 강사에게 보이나요?", a: "아니요. 담당자 이름·연락처·이메일은 공고에도, 강사 화면에도 나오지 않아요. 섭외가 확정된 강사님에게만 운영자가 필요한 범위에서 연결해 드려요." },
  { q: "담당자가 바뀌면 어떻게 하나요?", a: "새 담당자가 기관 담당자로 가입한 뒤 운영자 이메일로 알려 주세요. 의뢰를 새 계정으로 옮겨 드려요." },
  { q: "의뢰를 취소하고 싶어요.", a: "운영자 이메일로 알려 주시면 바로 정리해 드려요. 올라간 모집 공고는 내 의뢰에서 [모집 마감]을 누르면 바로 내려가요." },
  { q: "문자(광고성 정보) 수신은 어떻게 끄나요?", a: "사이트 맨 아래 '문자 수신 설정'에서 언제든 켜고 끌 수 있어요." },
];

function Heading() {
  return (
    <>
      <p className="text-[13px] font-bold text-brand">기관 담당자 전용</p>
      <h1 className="mt-1 text-[26px] font-bold leading-snug tracking-tight md:text-[30px]">강사잇다 활용설명서</h1>
      <p className="mt-1.5 text-[15px] leading-relaxed text-muted">강사잇다에 맡기기·공고만 올리기부터 강사 고르기, 확정, 만족도까지 — 강사잇다를 이렇게 쓰시면 돼요.</p>
    </>
  );
}

function Section({ id, n, title, children }: { id: string; n: number; title: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="mt-4 scroll-mt-20 rounded-card bg-white p-5 text-[15px] leading-relaxed text-ink md:p-6">
      <h2 id={`${id}-title`} className="text-[19px] font-bold tracking-tight text-ink">
        <span className="nums mr-1.5 text-brand">{n}.</span>
        {title}
      </h2>
      <div className="mt-3 flex flex-col gap-3">{children}</div>
    </section>
  );
}

function Steps({ items }: { items: ReactNode[] }) {
  return (
    <ol className="flex flex-col gap-2.5">
      {items.map((item, i) => (
        <li key={i} className="flex gap-3">
          <span className="nums flex h-7 w-7 shrink-0 items-center justify-center rounded-badge bg-bg text-[13px] font-bold text-ink">{i + 1}</span>
          <span className="pt-0.5">{item}</span>
        </li>
      ))}
    </ol>
  );
}

function Tip({ children }: { children: ReactNode }) {
  return <p className="rounded-control bg-accent/10 px-4 py-3 text-[14px] leading-relaxed text-ink">💡 {children}</p>;
}
