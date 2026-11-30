"use client";

import { usePathname } from "next/navigation";
import { KAKAO_CHAT_URL } from "@/lib/site";

/**
 * 화면 오른쪽 아래에 떠 있는 '카톡 문의' 버튼. 누르면 카카오톡 채널 '강사잇다' 1:1 채팅방이 새 창으로 열린다 (lib/site.ts 의 KAKAO_CHAT_URL).
 * - 휴대폰: 하단 탭(높이 4rem) 바로 위에 띄워 탭을 가리지 않는다. 넓은 휴대폰에서도 가운데 430px 본문의 오른쪽 끝에 맞춘다.
 * - PC: 오른쪽 아래 구석.
 * - 관리자 화면(/admin)과 출강잇다(/chulgang)에는 띄우지 않는다.
 * 색은 카카오톡 노랑(#FEE500)에 검은 글자 — 사람들이 '카톡'으로 바로 알아보는 색이다.
 */
export default function KakaoChatButton() {
  const pathname = usePathname();
  if (pathname.startsWith("/admin") || pathname.startsWith("/chulgang")) return null;

  return (
    <a
      href={KAKAO_CHAT_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="카카오톡으로 문의하기 (새 창)"
      className="fixed right-[max(1rem,calc(50vw-215px+1rem))] bottom-[calc(4rem+1px+0.75rem+env(safe-area-inset-bottom))] z-20 flex h-12 items-center gap-1.5 rounded-badge bg-[#FEE500] pr-4 pl-3.5 text-[15px] font-bold text-[#191919] shadow-[0_4px_14px_rgba(0,0,0,0.15)] transition-transform active:scale-95 md:right-6 md:bottom-6 md:h-14 md:pr-5 md:pl-4 md:text-[16px]"
    >
      {/* 말풍선 아이콘 */}
      <svg viewBox="0 0 24 24" aria-hidden="true" className="h-[22px] w-[22px] md:h-6 md:w-6" fill="currentColor">
        <path d="M12 3.5c-5.25 0-9.5 3.3-9.5 7.36 0 2.63 1.78 4.93 4.46 6.23l-.9 3.3c-.08.3.26.54.52.36l3.92-2.6c.49.06.99.1 1.5.1 5.25 0 9.5-3.3 9.5-7.39C21.5 6.8 17.25 3.5 12 3.5Z" />
      </svg>
      카톡 문의
    </a>
  );
}
