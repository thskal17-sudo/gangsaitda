"use client";

import { usePathname } from "next/navigation";

/** 맨 위 그라데이션을 까는 메뉴 화면 (아래 화면들까지 포함). 홈은 components/home-hero.tsx 가 따로 깐다 */
const SECTIONS = ["/jobs", "/certificates", "/request", "/notices"];

/**
 * 채용정보 · 자기개발 · 강사섭외 · 공지사항 화면 맨 위의 옅은 남색 그라데이션 (홈 첫 화면과 같은 빛깔).
 * 로고·메뉴 띠 뒤부터 퍼져 아래로 흰 바탕에 자연스럽게 사라진다. 띠는 맨 위에 있을 때 투명해진다
 * (app/globals.css 의 .site-header — data-hero-gradient 가 있는 화면에서만).
 * 화면 맨 위(문서 맨 위)에 붙고 함께 스크롤된다. 글자·카드 뒤에 깔린다.
 */
export default function PageGradient() {
  const pathname = usePathname();
  if (!SECTIONS.some((s) => pathname === s || pathname.startsWith(`${s}/`))) return null;
  return (
    <div
      aria-hidden="true"
      data-hero-gradient
      className="pointer-events-none absolute top-0 left-0 -z-10 h-[380px] w-full bg-[radial-gradient(120%_100%_at_50%_0%,#E4ECFA_0%,#F1F5FC_45%,#FFFFFF_100%)] md:h-[460px] md:bg-[radial-gradient(60%_100%_at_50%_0%,#E4ECFA_0%,#F1F5FC_50%,#FFFFFF_100%)]"
    />
  );
}
