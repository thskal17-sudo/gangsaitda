import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Fragment } from "react";
import { formatKoreanDate } from "@/lib/date";
import { getNotice, noticeImageUrl } from "@/lib/notices";

export async function generateMetadata({ params }: PageProps<"/notices/[id]">): Promise<Metadata> {
  const { id } = await params;
  const notice = await getNotice(id);
  return notice
    ? { title: notice.title, description: `${notice.title} — 강사잇다 공지사항` }
    : { title: "공지를 찾을 수 없습니다", robots: { index: false } };
}

/** 공지사항 글 하나 (누구나). 사진이 있으면 제목 아래에 보여 주고, 내용은 적은 그대로(줄바꿈 포함), https:// 주소는 링크로 바꾼다. */
export default async function NoticePage({ params }: PageProps<"/notices/[id]">) {
  await connection();
  const { id } = await params;
  const notice = await getNotice(id);
  if (!notice) notFound();

  const edited = notice.updatedDate !== notice.createdDate;
  const imageUrl = noticeImageUrl(notice.image);

  return (
    <article className="mx-auto w-full max-w-[760px]">
      <Link href="/notices" className="inline-flex items-center gap-1 text-sm font-medium text-muted transition-colors hover:text-ink">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-4" aria-hidden="true">
          <path d="m15 18-6-6 6-6" />
        </svg>
        공지사항 목록
      </Link>

      <h1 className="mt-3 text-[24px] font-bold leading-snug tracking-tight text-ink md:text-[30px]">{notice.title}</h1>
      <p className="nums mt-2 text-sm text-muted">
        {formatKoreanDate(notice.createdDate)}
        {edited && ` · ${formatKoreanDate(notice.updatedDate)} 수정`}
      </p>

      {imageUrl && (
        // 운영자가 올린 사진 (저장소 공개 주소). 크기가 제각각이라 가로에 맞추고 비율은 그대로 둔다.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={imageUrl} alt={notice.title} className="mt-5 block h-auto w-full rounded-card border border-line bg-white" />
      )}

      <div className="mt-5 rounded-card border border-line bg-white p-5 text-[15px] leading-relaxed whitespace-pre-line text-ink [overflow-wrap:anywhere] md:p-8 md:text-[16px]">
        <LinkedText text={notice.body} />
      </div>
    </article>
  );
}

/** 글 속 https:// · http:// 주소를 누를 수 있는 링크로 (새 창). 나머지 글자는 그대로. */
function LinkedText({ text }: { text: string }) {
  const parts = text.split(/(https?:\/\/[^\s<>"']+)/g);
  return (
    <>
      {parts.map((part, i) => {
        if (i % 2 === 0) return <Fragment key={i}>{part}</Fragment>;
        // 문장 끝의 마침표·괄호 등은 주소에서 뺀다
        const url = part.replace(/[.,)\]}!?。]+$/, "");
        const tail = part.slice(url.length);
        return (
          <Fragment key={i}>
            <a href={url} target="_blank" rel="noopener noreferrer" className="font-medium text-brand underline underline-offset-2">
              {url}
            </a>
            {tail}
          </Fragment>
        );
      })}
    </>
  );
}
