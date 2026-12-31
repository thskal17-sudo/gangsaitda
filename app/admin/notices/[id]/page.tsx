import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import AdminNoticeForm from "@/components/admin-notice-form";
import AdminShell, { NotAdminCard } from "@/components/admin-shell";
import NotFoundCard from "@/components/not-found-card";
import { checkAdmin } from "@/lib/admin";
import { formatKoreanDate } from "@/lib/date";
import { getNotice, noticeImageUrl } from "@/lib/notices";

export const metadata: Metadata = { title: "공지 고치기", robots: { index: false, follow: false } };

/** 관리자 · 공지 고치기·지우기. 공지사항 목록(관리자)에서 공지를 누르면 들어온다. */
export default async function AdminEditNoticePage({ params }: PageProps<"/admin/notices/[id]">) {
  await connection();
  const { id } = await params;
  if (!(await checkAdmin(`/admin/notices/${encodeURIComponent(id)}`))) return <NotAdminCard />;

  const notice = await getNotice(id);

  return (
    <AdminShell active="notices">
      {notice ? (
        <>
          <Link href="/admin/notices" className="text-sm font-semibold text-muted hover:text-ink">
            ← 공지사항
          </Link>
          <h1 className="mt-2 text-[26px] font-bold leading-snug tracking-tight md:text-[30px]">공지 고치기</h1>
          <p className="mt-1 text-sm text-muted">
            <span className="nums">{formatKoreanDate(notice.createdDate)}</span>에 올린 공지 ·{" "}
            <Link href={`/notices/${notice.id}`} className="font-semibold text-brand hover:underline">
              사이트에서 보기
            </Link>
          </p>
          <div className="mt-5 max-w-[720px]">
            <AdminNoticeForm
              notice={{ id: notice.id, values: { title: notice.title, body: notice.body }, imageUrl: noticeImageUrl(notice.image) }}
            />
          </div>
        </>
      ) : (
        <NotFoundCard
          title="공지를 찾을 수 없어요"
          description="주소가 틀렸거나 지워진 공지예요."
          primary={{ href: "/admin/notices", label: "공지사항 관리로" }}
        />
      )}
    </AdminShell>
  );
}
