import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import AdminNoticeForm from "@/components/admin-notice-form";
import AdminShell, { NotAdminCard } from "@/components/admin-shell";
import { checkAdmin } from "@/lib/admin";

export const metadata: Metadata = { title: "새 공지 쓰기", robots: { index: false, follow: false } };

/** 관리자 · 새 공지 쓰기 */
export default async function AdminNewNoticePage() {
  await connection();
  if (!(await checkAdmin("/admin/notices/new"))) return <NotAdminCard />;

  return (
    <AdminShell active="notices">
      <Link href="/admin/notices" className="text-sm font-semibold text-muted hover:text-ink">
        ← 공지사항
      </Link>
      <h1 className="mt-2 text-[26px] font-bold leading-snug tracking-tight md:text-[30px]">새 공지 쓰기</h1>
      <p className="mt-1 text-sm text-muted">올리면 공지사항 화면 맨 위와 홈 화면 공지 칸에 바로 보여요.</p>
      <div className="mt-5 max-w-[720px]">
        <AdminNoticeForm />
      </div>
    </AdminShell>
  );
}
