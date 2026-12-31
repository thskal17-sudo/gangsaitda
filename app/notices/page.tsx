import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { daysBetween, formatKoreanDate, todayInSeoul } from "@/lib/date";
import { getNotices } from "@/lib/notices";

export const metadata: Metadata = {
  title: "공지사항",
  description: "강사잇다 운영 소식과 안내를 알려 드려요.",
};

/**
 * 공지사항 목록 (누구나). 새 글이 위. 운영자가 관리자 화면 '공지사항'에서 쓴다.
 * 들어오는 곳: PC 위쪽 메뉴 '공지사항', 사이트 맨 아래 링크, 홈 화면 최근 공지 칸(3개).
 */
export default async function NoticesPage() {
  await connection();
  const notices = (await getNotices()) ?? [];

  const today = todayInSeoul();

  return (
    <div className="mx-auto w-full max-w-[880px]">
      <h1 className="text-[26px] font-bold leading-snug tracking-tight md:text-[30px]">공지사항</h1>
      <p className="mt-1 text-sm text-muted">강사잇다 운영 소식과 안내를 알려 드려요.</p>

      {/* 목록: 위에 남색 굵은 선, 줄마다 제목 · 본문 첫 줄 요약 · 날짜(PC 는 오른쪽, 휴대폰은 요약 아래) */}
      <div className="mt-6 border-t-2 border-brand md:mt-8">
        {notices.length === 0 ? (
          <p className="border-b border-line px-1 py-12 text-center text-[15px] text-muted">아직 공지사항이 없어요.</p>
        ) : (
          <ul>
            {notices.map((n) => (
              <li key={n.id} className="border-b border-line">
                <Link
                  href={`/notices/${n.id}`}
                  className="group flex flex-col gap-1 px-1 py-4 transition-colors hover:bg-bg/60 md:flex-row md:items-center md:gap-6 md:px-3 md:py-5"
                >
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 text-[16px] font-bold leading-snug tracking-tight text-ink group-hover:text-brand md:text-[17px]">
                      {n.title}
                    </span>
                    {n.summary && <span className="mt-1 block truncate text-[14px] text-muted">{n.summary}</span>}
                  </span>
                  <span className="nums shrink-0 text-[13px] text-muted md:text-[14px]">{listDate(today, n.createdDate)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/** "12월 28일". 반년보다 오래된 공지는 연도까지 ("2026년 3월 2일") */
function listDate(today: string, date: string): string {
  const label = formatKoreanDate(date).replace(/\(.\)$/, "");
  return daysBetween(date, today) <= 183 ? label.replace(/^\d{4}년 /, "") : label;
}
