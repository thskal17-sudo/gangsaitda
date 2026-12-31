"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { type ReactNode, Suspense } from "react";
import LogoutRow from "@/components/mypage-logout";

export type AccountMenuItem = {
  href: string;
  label: string;
  /** 오른쪽 작은 숫자·상태 (예: "5건", "등록 전") */
  info?: string;
  /** info 를 주황으로 (해야 할 일) */
  accent?: boolean;
};

/** 왼쪽 메뉴를 두지 않는 화면 (비밀번호 새로 정하기·회원 탈퇴는 혼자 집중하는 화면) */
const NO_MENU = ["/account/new-password", "/account/delete"];

/**
 * 마이페이지 틀: PC(가로 1024px 이상)에서 왼쪽에 마이페이지 세로 메뉴, 오른쪽에 각 화면.
 * 지금 보는 메뉴는 남색. 휴대폰·태블릿은 메뉴 없이 화면만 (대시보드 아래 '바로가기'를 쓴다).
 * 메뉴 내용(회원 종류별 항목·숫자)은 app/account/layout.tsx 가 정해 준다.
 */
export default function AccountShell({ items, children }: { items: AccountMenuItem[] | null; children: ReactNode }) {
  const pathname = usePathname();
  if (!items || NO_MENU.some((p) => pathname.startsWith(p))) return <>{children}</>;
  return (
    <div className="lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:items-start lg:gap-8">
      <aside className="hidden lg:sticky lg:top-24 lg:block">
        <nav aria-label="마이페이지 메뉴" className="rounded-card border border-line bg-white p-2.5">
          <p className="px-3 pt-2 pb-2 text-[13px] font-semibold text-muted">마이페이지</p>
          <ul className="flex flex-col gap-0.5">
            <Suspense fallback={items.map((item) => <MenuLink key={item.href} item={item} active={false} />)}>
              <MenuLinks items={items} />
            </Suspense>
          </ul>
          <div className="mt-2 border-t border-line pt-1 [&_button]:min-h-[44px] [&_button]:rounded-control [&_button]:px-3 [&_button]:text-[15px]">
            <LogoutRow />
          </div>
        </nav>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** 지금 주소에 맞는 메뉴를 남색으로 (관심 공고 / 지원·추천 은 같은 화면을 ?tab=progress 로 나눈다) */
function MenuLinks({ items }: { items: AccountMenuItem[] }) {
  const pathname = usePathname();
  const progress = useSearchParams().get("tab") === "progress";
  const isActive = (href: string) => {
    if (href === "/account") return pathname === "/account";
    if (href === "/account/applications?tab=progress") return pathname === "/account/applications" && progress;
    if (href === "/account/applications") return pathname === "/account/applications" && !progress;
    return pathname === href || pathname.startsWith(`${href}/`);
  };
  return items.map((item) => <MenuLink key={item.href} item={item} active={isActive(item.href)} />);
}

function MenuLink({ item, active }: { item: AccountMenuItem; active: boolean }) {
  return (
    <li>
      <Link
        href={item.href}
        aria-current={active ? "page" : undefined}
        className={`flex min-h-[44px] items-center gap-2 rounded-control px-3 text-[15px] font-semibold transition-colors ${
          active ? "bg-brand text-white" : "text-ink hover:bg-bg"
        }`}
      >
        <span className="min-w-0 flex-1 truncate">{item.label}</span>
        {item.info && (
          <span className={`nums shrink-0 text-[12px] font-bold ${active ? "text-white/75" : item.accent ? "text-accent" : "text-muted"}`}>{item.info}</span>
        )}
      </Link>
    </li>
  );
}
