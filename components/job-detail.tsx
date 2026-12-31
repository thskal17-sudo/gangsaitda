import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { formatKoreanDate } from "@/lib/date";
import type { JobDetail } from "@/lib/jobs";

/* 공고 상세 화면을 이루는 조각들. */

export type Fact = { label: string; value?: string | number };

/** 이름표 + 값 목록. 값이 비어 있는 줄은 보여주지 않는다. */
export function FactList({ facts }: { facts: Fact[] }) {
  const shown = facts.filter((fact) => fact.value !== undefined && fact.value !== "");

  return (
    <dl className="grid grid-cols-[5rem_minmax(0,1fr)] gap-x-3 gap-y-2.5 text-sm">
      {shown.map((fact) => (
        <Fragment key={fact.label}>
          <dt className="text-muted">{fact.label}</dt>
          <dd className="nums font-medium text-ink [overflow-wrap:anywhere]">{fact.value}</dd>
        </Fragment>
      ))}
    </dl>
  );
}

/**
 * 제목이 있는 흰 카드 한 칸 (상세 내용, 지원 자격 등).
 * 수집한 공고에는 원문 주소처럼 띄어쓰기 없이 아주 긴 글자가 들어 있어, 그런 글자는 아무 데서나 잘라 카드 안에서 줄을 바꾼다
 * (overflow-wrap: anywhere — 휴대폰에서 긴 주소 때문에 화면이 옆으로 밀리지 않게).
 */
export function TextSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-card border border-line bg-white p-5 md:p-6">
      <h2 className="text-[17px] font-bold tracking-tight text-ink">{title}</h2>
      <div className="mt-2.5 text-[15px] leading-relaxed text-ink [overflow-wrap:anywhere]">{children}</div>
    </section>
  );
}

/** 한 줄에 하나씩 적은 글을 점 목록으로 보여준다. */
/** 한글 문서 기호 글꼴의 머리표(U+F0A6 등 사용자 정의 영역 글자). 화면에 '≣' 같은 모양으로 나와 뺀다. 줄 앞 점은 목록이 붙인다. */
const SYMBOL_GLYPH = /[\uE000-\uF8FF]/g;

export function LineList({ text }: { text: string }) {
  const lines = text
    .split("\n")
    .map((line) => line.replace(SYMBOL_GLYPH, "").trim())
    .filter(Boolean);

  return (
    <ul className="list-disc space-y-1 pl-5 marker:text-muted">
      {lines.map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  );
}

type ApplyAction = { key: string; href: string; label: string; note: string; external?: boolean };

/** 지원 방법 버튼들. 지원서 링크 → 이메일 순서이고, 맨 앞의 것을 가장 눈에 띄게 한다. */
export function ApplyActions({ job }: { job: JobDetail }) {
  const actions: ApplyAction[] = [];

  // 운영자가 입력한 값이라도 http(s) 주소만 링크로 만든다 (엉뚱한 스크립트 주소 방지).
  if (job.applyUrl && /^https?:\/\//i.test(job.applyUrl)) {
    actions.push({
      key: "url",
      href: job.applyUrl,
      label: "지원서 작성하러 가기",
      note: "기관 사이트로 이동합니다",
      external: true,
    });
  }
  if (job.applyEmail) {
    const subject = encodeURIComponent(`[강사잇다] ${job.title} 지원`);
    actions.push({
      key: "email",
      href: `mailto:${job.applyEmail}?subject=${subject}`,
      label: "이메일로 지원하기",
      note: job.applyEmail,
    });
  }

  return (
    <div className="mt-5 border-t border-line pt-5">
      <h2 className="text-sm font-bold text-ink">지원 방법</h2>
      {job.documents && <p className="mt-1.5 text-sm text-muted">제출 서류: {job.documents}</p>}

      {actions.length === 0 ? (
        <p className="mt-3 rounded-control bg-bg px-4 py-3 text-sm text-ink">
          방문·우편 접수 등 이메일로 받지 않는 공고입니다. 지원 방법은 위 <b>원문 공고</b>에서 확인해 주세요.
        </p>
      ) : (
        <ul className="mt-3 flex flex-col gap-3">
          {actions.map((action, index) => (
            <li key={action.key}>
              <a
                href={action.href}
                {...(action.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                className={`flex h-14 items-center justify-center rounded-control text-[16px] font-semibold transition-colors ${
                  index === 0
                    ? "bg-brand text-white hover:bg-brand/90"
                    : "bg-bg text-ink hover:bg-line"
                }`}
              >
                {action.label}
              </a>
              <p className="nums mt-1 text-center text-xs break-all text-muted">{action.note}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** 원문 공고 링크. 새 창으로 열린다. 운영자가 입력한 값이라도 http(s) 주소만 링크로 만든다. */
export function SourceLink({ url }: { url?: string }) {
  if (!url || !/^https?:\/\//i.test(url)) return null;

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand underline-offset-2 hover:underline"
    >
      원문 공고 보기
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-3.5 w-3.5"
        aria-hidden="true"
      >
        <path d="M7 17 17 7M9 7h8v8" />
      </svg>
    </a>
  );
}

/** 마감이 지난 공고에서 지원 버튼 대신 보여준다. */
export function ClosedNotice() {
  return (
    <p className="mt-5 rounded-control bg-bg px-4 py-3 text-center text-sm font-semibold text-muted">
      마감된 공고입니다
    </p>
  );
}

/**
 * 비회원에게 회원 전용 내용 대신 보여주는 안내. 가입·로그인 뒤 next 화면으로 돌아오게 한다.
 * 기본 문구는 공고 상세용이고, 강사섭외 화면처럼 다른 곳에서는 문구를 바꿔 쓴다.
 */
export function MembersOnlyNotice({
  next,
  title = "회원만 볼 수 있는 내용입니다",
  description = "기관, 지역, 마감일, 수업 일정, 지원 방법, 원문 공고는 회원가입 후 볼 수 있습니다.",
  cta = "무료 회원가입하고 자세히 보기",
}: {
  next: string;
  title?: string;
  description?: string;
  cta?: string;
}) {
  const query = `?next=${encodeURIComponent(next)}`;

  return (
    <section className="rounded-card border border-line bg-white p-6 text-center md:p-10">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-badge bg-brand/12 text-brand">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.9}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-6 w-6"
          aria-hidden="true"
        >
          <rect x="4" y="10.5" width="16" height="10.5" rx="2.5" />
          <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
        </svg>
      </span>
      <h2 className="mt-4 text-lg font-bold text-ink">{title}</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        {description}
        <br />
        가입은 무료입니다.
      </p>
      <Link
        href={`/signup${query}`}
        className="mx-auto mt-6 flex h-14 w-full max-w-xs items-center justify-center rounded-control bg-brand text-[16px] font-semibold text-white transition-colors hover:bg-brand/90"
      >
        {cta}
      </Link>
      <p className="mt-3 text-sm text-muted">
        이미 회원이세요?{" "}
        <Link href={`/login${query}`} className="font-semibold text-brand underline-offset-2 hover:underline">
          로그인
        </Link>
      </p>
    </section>
  );
}

/** 기관이 강사잇다에 직접 올린 공고 표시 */
export function FromRequestBadge() {
  return <span className="shrink-0 rounded-badge bg-brand px-2 py-0.5 text-[11px] font-semibold text-white">강사잇다 모집</span>;
}

/**
 * 기관이 직접 올린 공고의 지원 방법. 담당자 연락처는 공개하지 않고 강사잇다가 지원을 받는다.
 * 강사 회원은 [지원하기]로 프로필·파일을 기관에 보낸다. 이미 지원했으면 지원한 날과 진행 상태를 보여 준다.
 */
export function PostingApply({
  jobId,
  memberType,
  application,
}: {
  jobId: string;
  memberType: "강사" | "기관" | null;
  application: { appliedDate: string; status: string } | null;
}) {
  const progress =
    application?.status === "확정"
      ? "섭외가 확정됐어요. 운영자가 연락드려요."
      : application?.status === "불발"
        ? "이번에는 함께하기 어렵게 됐어요."
        : application?.status === "연락 중"
          ? "운영자가 일정을 맞추고 있어요."
          : "기관이 검토한 뒤 고르면 운영자가 연락드려요.";

  return (
    <div className="mt-5 border-t border-line pt-5">
      <h2 className="text-sm font-bold text-ink">지원 방법</h2>
      <p className="mt-2 text-sm leading-relaxed text-ink">
        이 공고는 기관이 강사잇다에 직접 올렸어요. <b>지원은 강사잇다에서 바로 해요.</b>
        <br />
        등록해 둔 프로필과 올린 파일을 기관이 보고 골라요. 연락처는 섭외가 확정된 뒤에만 기관에 알려요.
      </p>
      {memberType === "기관" ? (
        <p className="mt-3 rounded-control bg-bg px-4 py-3 text-sm text-muted">강사 회원만 지원할 수 있어요.</p>
      ) : application ? (
        <p className="nums mt-3 rounded-control bg-ok/10 px-4 py-3 text-sm leading-relaxed text-ink">
          <b className="text-ok">{formatKoreanDate(application.appliedDate)}에 지원했어요.</b> {progress}
        </p>
      ) : (
        <Link
          href={`/jobs/${jobId}/apply`}
          className="mt-3 flex h-14 items-center justify-center rounded-control bg-brand text-[16px] font-semibold text-white transition-colors hover:bg-brand/90"
        >
          이 공고에 지원하기
        </Link>
      )}
    </div>
  );
}
