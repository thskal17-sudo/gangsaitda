import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import AdminShell, { NotAdminCard } from "@/components/admin-shell";
import { checkAdmin } from "@/lib/admin";
import { formatKoreanDate } from "@/lib/date";
import { getNotices } from "@/lib/notices";

export const metadata: Metadata = { title: "공지사항 관리", robots: { index: false, follow: false } };

/** 관리자 · 공지사항. 목록을 보고, 새로 쓰거나 고치고 지운다. 저장하면 /notices 에 바로 보인다. */
export default async function AdminNoticesPage({ searchParams }: PageProps<"/admin/notices">) {
  await connection();
  if (!(await checkAdmin("/admin/notices"))) return <NotAdminCard />;

  const [notices, params] = await Promise.all([getNotices(), searchParams]);
  const done =
    typeof params.created === "string"
      ? "공지를 올렸어요. 공지사항 화면에 바로 보여요."
      : typeof params.updated === "string"
        ? "고친 내용을 저장했어요."
        : params.deleted === "1"
          ? "공지를 지웠어요."
          : null;

  return (
    <AdminShell active="notices">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-bold leading-snug tracking-tight md:text-[30px]">공지사항</h1>
          <p className="mt-1 text-sm text-muted">
            누구나 볼 수 있는{" "}
            <Link href="/notices" className="font-semibold text-brand hover:underline">
              공지사항 화면
            </Link>
            에 올라가요. 최근 공지 3개는 홈 화면에도 보여요.
          </p>
        </div>
        {notices && (
          <Link
            href="/admin/notices/new"
            className="flex h-11 shrink-0 items-center rounded-control bg-brand px-4 text-[15px] font-semibold text-white hover:bg-brand/90"
          >
            새 공지 쓰기
          </Link>
        )}
      </div>

      {done && (
        <p role="status" className="mt-4 rounded-control bg-ok/10 px-4 py-3 text-sm font-semibold text-ok">
          {done}
        </p>
      )}

      {!notices ? (
        <div className="mt-5 rounded-card border border-line bg-white p-5 md:p-6">
          <h2 className="text-[18px] font-bold tracking-tight">공지사항을 아직 쓸 수 없어요</h2>
          <p className="mt-2 text-[15px] leading-relaxed text-muted">
            Supabase 관리 화면 → SQL Editor 에 <code className="rounded bg-bg px-1.5 py-0.5 text-ink">supabase/notices.sql</code> 내용을
            붙여넣고 Run 을 한 번 눌러 주세요. 그다음 이 화면을 새로고침하면 &lsquo;새 공지 쓰기&rsquo;가 생겨요.
          </p>
        </div>
      ) : notices.length === 0 ? (
        <div className="mt-5 rounded-card border border-line bg-white p-5 text-[15px] text-muted md:p-6">아직 올린 공지가 없어요.</div>
      ) : (
        <ul className="mt-5 flex flex-col gap-2">
          {notices.map((n) => (
            <li key={n.id}>
              <Link
                href={`/admin/notices/${n.id}`}
                className="flex items-center justify-between gap-3 rounded-card border border-line bg-white px-5 py-4 transition-colors hover:bg-white/70"
              >
                <span className="min-w-0">
                  <span className="block truncate text-[16px] font-semibold text-ink">{n.title}</span>
                  <span className="nums mt-0.5 block text-[13px] text-muted">{formatKoreanDate(n.createdDate)}</span>
                </span>
                <span className="shrink-0 text-sm font-semibold text-muted">고치기 ›</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </AdminShell>
  );
}
