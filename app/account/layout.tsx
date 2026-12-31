import type { ReactNode } from "react";
import AccountShell, { type AccountMenuItem } from "@/components/account-shell";
import { getCurrentMember, getMemberType } from "@/lib/member";
import { getMyMatches, isFinished } from "@/lib/my-matches";
import { getMyRequests } from "@/lib/my-requests";
import { getMyProfile } from "@/lib/profile";
import { getMySavedCount } from "@/lib/saved-jobs";
import { getMySmsConsent } from "@/lib/sms-consent";

/**
 * 마이페이지(/account 와 그 아래 화면) 공통 틀. PC 에서는 왼쪽에 세로 메뉴가 붙는다 (components/account-shell.tsx).
 *   강사: 대시보드 · 관심 공고 · 지원·추천 현황 · 내 프로필 · 문자 수신 설정 (+ 로그아웃)
 *   기관: 대시보드 · 내 의뢰 · 강사섭외 의뢰하기 · 활용설명서 · 문자 수신 설정 (+ 로그아웃)
 * 비회원이면 메뉴 없이 화면만 (각 화면이 로그인으로 보낸다).
 */
export default async function AccountLayout({ children }: { children: ReactNode }) {
  const member = await getCurrentMember();
  if (!member) return <AccountShell items={null}>{children}</AccountShell>;
  const memberType = await getMemberType();
  const sms = await getMySmsConsent(member.id);
  const smsText = sms ? (sms.agreed ? "받음" : "받지 않음") : undefined;

  let items: AccountMenuItem[];
  if (memberType === "기관") {
    const requests = await getMyRequests().catch(() => null);
    items = [
      { href: "/account", label: "대시보드" },
      { href: "/account/requests", label: "내 의뢰", info: requests ? `${requests.length}건` : undefined },
      { href: "/request", label: "강사섭외 의뢰하기" },
      { href: "/guide", label: "활용설명서" },
      { href: "/account/sms", label: "문자 수신 설정", info: smsText },
    ];
  } else {
    const [savedCount, matches, profile] = await Promise.all([getMySavedCount(), getMyMatches(), getMyProfile(member.id)]);
    const ongoing = matches?.filter((m) => !isFinished(m)).length;
    items = [
      { href: "/account", label: "대시보드" },
      { href: "/account/applications", label: "관심 공고", info: savedCount === null ? undefined : `${savedCount}건` },
      { href: "/account/applications?tab=progress", label: "지원·추천 현황", info: ongoing === undefined ? undefined : `${ongoing}건` },
      { href: "/account/profile", label: "내 프로필", info: profile ? "등록함" : "등록 전", accent: !profile },
      { href: "/account/sms", label: "문자 수신 설정", info: smsText },
    ];
  }
  return <AccountShell items={items}>{children}</AccountShell>;
}
