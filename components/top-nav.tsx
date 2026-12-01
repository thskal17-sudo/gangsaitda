"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PC_TABS, isTabActive } from "@/components/nav-tabs";

/**
 * PC 화면(가로 768px 이상)의 위쪽 메뉴 4칸 (채용정보 · 자기개발 · 강사섭외 · 공지사항). 휴대폰에서는 숨기고 하단 탭을 쓴다.
 * 홈은 왼쪽 로고, 로그인·회원가입·마이페이지는 오른쪽 버튼, 로그아웃은 마이페이지 안에 있다.
 */
export default function TopNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="주요 메뉴" className="hidden md:block">
      <ul className="flex items-center gap-1">
        {PC_TABS.map((tab) => {
          const isActive = isTabActive(tab.href, pathname);
          return (
            <li key={tab.href}>
              <Link href={tab.href} aria-current={isActive ? "page" : undefined} className={itemClass(isActive)}>
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/* 하단 탭과 같은 표시 방식: 지금 보는 메뉴는 연파랑 알약 + 굵은 파란 글씨 */
function itemClass(isActive: boolean) {
  return `flex h-10 items-center rounded-badge px-4 text-[15px] transition-colors ${
    isActive ? "bg-brand/12 font-bold text-brand" : "font-medium text-muted hover:text-ink"
  }`;
}
