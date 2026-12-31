import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

export const metadata: Metadata = { title: "자기개발" };

/**
 * 자기개발 (준비 중). 한국엑스퍼트교육원 자격증 과정 안내·신청이 열리기 전까지 보여 주는 안내 화면.
 *   큰 남색 판 — 왼쪽: [곧 열려요] / 강사 경력을 키울 때, / 흰 글씨 로고(public/logo-white.png) / 설명 / [공지사항 보기] [홈으로]
 *               오른쪽: 로고의 주황 "잇"을 크게 키운 그림 (판 밖으로 살짝 잘림. 휴대폰은 오른쪽 위 모서리에 작게)
 */
export default function CertificatesPage() {
  return (
    <section>
      <h1 className="text-[26px] font-bold leading-snug tracking-tight md:text-[30px]">자기개발</h1>
      <p className="mt-1.5 text-[15px] leading-relaxed text-muted">강사 경력에 더할 자격증과 교육과정</p>

      <div className="relative mt-6 overflow-hidden rounded-[24px] bg-brand px-6 pt-10 pb-9 md:mt-8 md:rounded-[32px] md:px-14 md:py-20">
        <ItGraphic />

        <div className="relative max-w-[460px]">
          <span className="inline-flex h-7 items-center rounded-badge bg-white px-3 text-[12px] font-bold text-brand md:h-8 md:text-[13px]">
            곧 열려요
          </span>
          <h2 className="mt-4 text-[26px] leading-snug font-black tracking-tight text-white md:mt-5 md:text-[40px]">강사 경력을 키울 때,</h2>
          <Image
            src="/logo-white.png"
            alt="강사잇다"
            width={1600}
            height={472}
            className="mt-3 h-auto w-[150px] md:mt-4 md:w-[220px]"
          />
          <hr className="my-6 border-white/25 md:my-8" />
          <p className="text-[14px] leading-relaxed text-white/80 md:text-[16px]">
            한국엑스퍼트교육원의 자격증 과정 안내와 신청,
            <br />
            <b className="font-bold text-white">곧 이곳에서 할 수 있어요.</b> 열리면 공지사항으로 먼저 알려 드릴게요.
          </p>
          <div className="mt-6 flex gap-2.5 md:mt-8 md:gap-3">
            <Link
              href="/notices"
              className="flex h-12 items-center rounded-control bg-accent px-5 text-[15px] font-bold text-white transition-colors hover:bg-accent/90 md:h-14 md:px-7 md:text-[16px]"
            >
              공지사항 보기
            </Link>
            <Link
              href="/"
              className="flex h-12 items-center rounded-control bg-white/12 px-5 text-[15px] font-bold text-white transition-colors hover:bg-white/20 md:h-14 md:px-7 md:text-[16px]"
            >
              홈으로
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

/** 로고의 주황 "잇"(동그라미 · ㅅ · ㅣ)을 크게 키운 장식 그림. PC 는 오른쪽에 크게, 휴대폰은 오른쪽 위 모서리에 작게 */
function ItGraphic() {
  return (
    <svg
      viewBox="0 0 420 520"
      aria-hidden="true"
      className="pointer-events-none absolute -top-5 right-1 w-[104px] text-accent md:-top-20 md:right-6 md:w-[400px] lg:right-14"
      fill="none"
      stroke="currentColor"
      strokeWidth={46}
    >
      {/* ㅇ */}
      <circle cx="160" cy="130" r="112" />
      {/* ㅅ */}
      <path d="M48 420 160 308l112 112" strokeLinecap="square" strokeLinejoin="miter" />
      {/* ㅣ (위 짧은 점 + 긴 막대) */}
      <path d="M372 100v56M372 206v304" />
    </svg>
  );
}
