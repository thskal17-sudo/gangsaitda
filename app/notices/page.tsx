import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { formatKoreanDate } from "@/lib/date";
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

  return (
    <div className="mx-auto w-full max-w-[760px]">
      <h1 className="text-[26px] font-bold leading-snug tracking-tight md:text-[30px]">공지사항</h1>
      <p className="mt-1 text-sm text-muted">강사잇다 운영 소식과 안내를 알려 드려요.</p>

      {notices.length === 0 ? (
        <div className="mt-5 rounded-card border border-line bg-white px-5 py-10 text-center text-[15px] text-muted md:mt-6">아직 공지사항이 없어요.</div>
      ) : (
        <ul className="mt-5 flex flex-col gap-2 md:mt-6">
          {notices.map((n) => (
            <li key={n.id}>
              <Link
                href={`/notices/${n.id}`}
                className="group flex items-center justify-between gap-3 rounded-card border border-line bg-white px-5 py-4 md:px-6 md:py-5"
              >
                <span className="min-w-0 transition-transform duration-150 group-active:scale-[0.98]">
                  <span className="line-clamp-2 text-[16px] font-bold leading-snug tracking-tight text-ink md:text-[17px]">{n.title}</span>
                  <span className="nums mt-1 block text-[13px] text-muted">{formatKoreanDate(n.createdDate)}</span>
                </span>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-5 shrink-0 text-muted" aria-hidden="true">
                  <path d="m9 6 6 6-6 6" />
                </svg>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
