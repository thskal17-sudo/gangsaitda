import type { Metadata, Viewport } from "next";
import Image from "next/image";
import Link from "next/link";
// 글꼴: Pretendard (무료, 상업적 이용 가능). 화면에 나온 글자에 필요한 조각만 받는다.
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./globals.css";
import BottomNav from "@/components/bottom-nav";
import HeaderAuth from "@/components/header-auth";
import KakaoChatButton from "@/components/kakao-chat-button";
import PageViewTracker from "@/components/page-view-tracker";
import SiteFooter from "@/components/site-footer";
import TopNav from "@/components/top-nav";
import { getCurrentMember, getMemberType } from "@/lib/member";
import { SITE_URL } from "@/lib/site";

const DESCRIPTION = "부산·울산·경남·경북 학교·기관의 강사 공고를 한곳에서 확인하세요.";

/*
 * 검색·공유용 정보. 카톡·문자로 주소를 보내면 아래 제목·설명과 app/opengraph-image.png 가 미리보기로 뜬다.
 * 미리보기 그림 주소는 metadataBase(대표 주소, lib/site.ts 의 SITE_URL) 기준으로 만든다.
 */
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "강사잇다 — 강사와 기관을 잇다", template: "%s | 강사잇다" },
  description: DESCRIPTION,
  applicationName: "강사잇다",
  openGraph: {
    type: "website",
    locale: "ko_KR",
    siteName: "강사잇다",
    title: "강사잇다 — 강사와 기관을 잇다",
    description: DESCRIPTION,
  },
  twitter: { card: "summary_large_image" },
  /*
   * 검색엔진 소유 확인용 꼬리표. 구글 서치 콘솔·네이버 서치어드바이저가 준 코드를
   * Vercel 환경 변수(GOOGLE_SITE_VERIFICATION, NAVER_SITE_VERIFICATION)에 넣으면 <head> 에 들어간다.
   */
  verification: {
    ...(process.env.GOOGLE_SITE_VERIFICATION ? { google: process.env.GOOGLE_SITE_VERIFICATION } : {}),
    ...(process.env.NAVER_SITE_VERIFICATION ? { other: { "naver-site-verification": process.env.NAVER_SITE_VERIFICATION } } : {}),
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffffff",
};

/*
 * 화면 폭에 따라 두 가지 모양을 쓴다.
 * - 휴대폰 (768px 미만): 390px 기준. 넓어도 가운데 430px 로 모으고, 메뉴는 하단 탭.
 * - PC·태블릿 (768px 이상): 본문 최대 1080px, 메뉴는 위쪽 띠 오른쪽.
 */
export default async function RootLayout({ children }: LayoutProps<"/">) {
  // 위쪽 띠에 로그인/로그아웃 중 무엇을 보여줄지 정한다.
  const member = await getCurrentMember();
  const memberType = await getMemberType();

  return (
    <html lang="ko" className="antialiased">
      <body className="flex min-h-dvh flex-col bg-white font-sans text-ink">
        <header className="sticky top-0 z-10 mx-auto w-full max-w-[430px] shrink-0 bg-white/90 backdrop-blur md:max-w-none">
          <div className="mx-auto flex h-14 items-center justify-between px-4 md:h-16 md:max-w-[1080px] md:px-8">
            {/* 로고 그림 (public/logo.png, 배경 투명). 글자 대신 그림이라 로고 모양이 그대로 나온다.
                처음 열 때 한 번 '강 → 사 → 잇 → 다' 순서로 타자 치듯 나타나고 커서가 깜빡인 뒤 사라진다 (app/globals.css 의 .logo-type) */}
            <Link href="/" aria-label="강사잇다 홈" className="flex items-center">
              <span className="logo-type relative inline-flex">
                <Image
                  src="/logo.png"
                  alt="강사잇다"
                  width={1600}
                  height={472}
                  loading="eager"
                  fetchPriority="high"
                  className="h-[28px] w-auto md:h-[34px]"
                />
                <span aria-hidden="true" className="logo-cursor" />
              </span>
            </Link>
            <div className="flex items-center gap-2 md:gap-4">
              <TopNav />
              <HeaderAuth isMember={member !== null} />
            </div>
          </div>
        </header>

        {/* 휴대폰 아래 여백 = 하단 탭 높이(4rem) + 탭 윗선(1px) + 위쪽과 같은 여백(1.25rem).
            이보다 작으면 맨 아래 내용이 하단 탭에 가려진다. PC 에는 하단 탭이 없다. */}
        <main className="mx-auto w-full max-w-[430px] flex-1 px-4 pt-5 pb-[calc(4rem+1px+1.25rem+env(safe-area-inset-bottom))] md:max-w-[1080px] md:px-8 md:pt-10 md:pb-16">
          {children}
          <SiteFooter isMember={member !== null} memberType={memberType} />
        </main>

        <BottomNav isMember={member !== null} />
        {/* 오른쪽 아래 '카톡 문의' 버튼 (카카오톡 채널 1:1 채팅). 관리자·출강잇다 화면에는 안 나온다 */}
        <KakaoChatButton />
        {/* 화면 열람 수 세기 (운영자 현황용, 누가 왔는지는 적지 않음) */}
        <PageViewTracker />
      </body>
    </html>
  );
}
