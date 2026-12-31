import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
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
    <div className="mx-auto w-full max-w-[1030px]">
      <h1 className="text-[26px] font-bold leading-snug tracking-tight md:text-[30px]">공지사항</h1>
      <p className="mt-1 text-sm text-muted">강사잇다 운영 소식과 안내를 알려 드려요.</p>

      <p className="mt-6 text-[14px] text-muted md:mt-8 md:text-[15px]">
        총 <b className="nums font-bold text-ink">{notices.length}</b> 건
      </p>

      {/* 게시판 표: 위에 진한 선, 머리줄(제목 · 작성일), 줄마다 제목 · 작성일. 휴대폰은 머리줄 없이 제목 아래 작성일 */}
      <div className="mt-3 border-t border-ink">
        <div className="hidden border-b border-line text-[15px] font-semibold text-ink md:grid md:grid-cols-[minmax(0,1fr)_160px]">
          <span className="py-4 text-center">제목</span>
          <span className="py-4 text-center">작성일</span>
        </div>
        {notices.length === 0 ? (
          <p className="border-b border-line py-12 text-center text-[15px] text-muted">아직 공지사항이 없어요.</p>
        ) : (
          <ul>
            {notices.map((n) => (
              <li key={n.id} className="border-b border-line">
                <Link
                  href={`/notices/${n.id}`}
                  className="group flex flex-col gap-1 px-1 py-4 transition-colors hover:bg-bg/60 md:grid md:grid-cols-[minmax(0,1fr)_160px] md:items-center md:gap-0 md:px-0 md:py-[18px]"
                >
                  <span className="line-clamp-2 text-[16px] font-medium leading-snug text-ink group-hover:text-brand md:px-6">{n.title}</span>
                  <span className="nums text-[13px] text-muted md:text-center md:text-[14px]">{n.createdDate}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
