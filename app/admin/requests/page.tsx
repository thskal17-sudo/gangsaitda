import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import RequestCard from "@/components/admin-request-card";
import RequestStatusButtons from "@/components/admin-request-status";
import AdminShell, { NotAdminCard } from "@/components/admin-shell";
import { checkAdmin } from "@/lib/admin";
import { getAllRequests, getFeedbacks, getMatchCounts, getPostingStatuses } from "@/lib/admin-requests";
import { todayInSeoul } from "@/lib/date";
import { REQUEST_STATUSES, type RequestStatus, isRequestStatus } from "@/lib/request-status";

export const metadata: Metadata = { title: "강사섭외 의뢰", robots: { index: false, follow: false } };

/**
 * 기관이 보낸 것의 종류 (instructor_requests.kind, supabase/direct-posting.sql).
 * - 의뢰 (offer): 강사잇다에 맡김. 강사잇다가 공고를 올려 모집하고, 운영자 추천도 한다.
 * - 공고만 올리기 (posting): 기관이 '공고만 올릴게요'. 기관이 쓴 공고를 운영자가 승인하면 된다 (추천은 하지 않음).
 */
const KINDS = { offer: "의뢰", posting: "공고만 올리기" } as const;
type Kind = keyof typeof KINDS;
const isKind = (v: unknown): v is Kind => v === "offer" || v === "posting";

/** 관리자 · 강사섭외 의뢰. 기관이 보낸 의뢰를 보고 처리 상태를 바꾼다. '섭외 요청 / 공고 요청'으로 나눠 볼 수 있다. */
export default async function AdminRequestsPage({ searchParams }: PageProps<"/admin/requests">) {
  await connection();
  if (!(await checkAdmin("/admin/requests"))) return <NotAdminCard />;

  const params = await searchParams;
  const filter = isRequestStatus(params.status) ? params.status : null;
  const kind = isKind(params.kind) ? params.kind : null;

  const today = todayInSeoul();
  const [requests, matchCounts, postings, feedbacks] = await Promise.all([getAllRequests(), getMatchCounts(), getPostingStatuses(), getFeedbacks()]);
  const reviewCount = [...postings.values()].filter((p) => p.status === "검토 중").length;
  // 의뢰 공고를 기관이 '고쳐 주세요'로 돌려보낸 것 (운영자가 고쳐서 다시 보내야 함)
  const changeCount = [...postings.values()].filter((p) => p.status === "수정 요청").length;
  const kindById = new Map(requests.map((r) => [r.id, r.kind]));
  const kindOf = (id: string): Kind => (kindById.get(id) === "직접" ? "posting" : "offer");
  const ofKind = kind ? requests.filter((r) => kindOf(r.id) === kind) : requests;
  const shown = filter ? ofKind.filter((r) => r.status === filter) : ofKind;
  const count = (s: RequestStatus) => requests.filter((r) => r.status === s).length;

  // 종류(kind)와 처리 상태(status)는 서로 유지된다
  const href = (k: Kind | null, s: RequestStatus | null) => {
    const sp = new URLSearchParams();
    if (k) sp.set("kind", k);
    if (s) sp.set("status", s);
    const q = sp.toString();
    return q ? `/admin/requests?${q}` : "/admin/requests";
  };
  const kindTabs: { label: string; count: number; href: string; active: boolean; tone?: string }[] = [
    { label: "전체", count: requests.length, href: href(null, filter), active: kind === null },
    { label: KINDS.offer, count: requests.filter((r) => kindOf(r.id) === "offer").length, href: href("offer", filter), active: kind === "offer" },
    {
      label: KINDS.posting,
      count: requests.filter((r) => kindOf(r.id) === "posting").length,
      href: href("posting", filter),
      active: kind === "posting",
      tone: "accent",
    },
  ];
  const chips: { label: string; href: string; active: boolean }[] = [
    { label: "모든 상태", href: href(kind, null), active: filter === null },
    ...REQUEST_STATUSES.map((s) => ({ label: s, href: href(kind, s), active: filter === s })),
  ];

  return (
    <AdminShell active="requests">
      <h1 className="text-[26px] font-bold leading-snug tracking-tight md:text-[30px]">강사섭외 의뢰</h1>
      <p className="mt-1 text-sm text-muted">
        기관이 보낸 의뢰예요. 담당자에게 연락한 뒤 처리 상태를 바꾸고, &lsquo;추천 강사 관리&rsquo;에서 기관 확인과 강사 추천을 해 주세요.
      </p>

      {params.failed && (
        <p role="alert" className="mt-4 rounded-card bg-warn/8 px-5 py-4 text-[15px] font-semibold text-warn">
          처리 상태를 바꾸지 못했어요. 잠시 뒤에 다시 시도해 주세요.
        </p>
      )}
      {reviewCount > 0 && (
        <p role="status" className="mt-4 rounded-card bg-accent/10 px-5 py-4 text-[15px] font-semibold text-accent">
          기관이 낸 모집 공고 <span className="nums">{reviewCount}</span>건이 검토를 기다려요.{" "}
          <Link href={href("posting", null)} className="underline underline-offset-2">
            &lsquo;공고만 올리기&rsquo;만 보기
          </Link>{" "}
          → &lsquo;공고 검토 요청&rsquo; 표시가 붙은 의뢰의 &lsquo;추천 강사 관리&rsquo;에서 승인하거나 반려해 주세요.
        </p>
      )}

      {changeCount > 0 && (
        <p role="status" className="mt-4 rounded-card bg-accent/10 px-5 py-4 text-[15px] font-semibold text-accent">
          기관이 고쳐 달라고 한 의뢰 공고가 <span className="nums">{changeCount}</span>건 있어요. &lsquo;공고 수정 요청&rsquo; 표시가 붙은 의뢰의
          &lsquo;추천 강사 관리&rsquo;에서 메모를 보고 고쳐서 다시 보내 주세요.
        </p>
      )}

      <dl className="mt-5 grid grid-cols-3 gap-3">
        {REQUEST_STATUSES.map((s) => (
          <div key={s} className="rounded-card border border-line bg-white p-4 md:p-5">
            <dt className="text-[13px] font-medium text-muted">{s === "접수" ? "새 의뢰 (접수)" : s}</dt>
            <dd className={`nums mt-1 text-[26px] font-bold tracking-tight ${s === "접수" && count(s) > 0 ? "text-accent" : "text-ink"}`}>
              {count(s)}
              <span className="ml-0.5 text-[15px] font-semibold text-muted">건</span>
            </dd>
          </div>
        ))}
      </dl>

      {/* 종류: 전체 · 섭외 요청 · 공고 요청 (밑줄 탭) */}
      <nav aria-label="의뢰 종류" className="mt-6 flex gap-1 border-b border-line">
        {kindTabs.map((t) => (
          <Link
            key={t.label}
            href={t.href}
            aria-current={t.active ? "page" : undefined}
            className={`-mb-px flex h-12 items-center gap-1.5 border-b-2 px-3 text-[16px] font-bold transition-colors md:px-4 ${
              t.active ? "border-ink text-ink" : "border-transparent text-muted hover:text-ink"
            }`}
          >
            {t.label}
            <span
              className={`nums rounded-badge px-2 py-0.5 text-[12px] font-semibold ${
                t.tone === "accent" && t.count > 0 ? "bg-accent/10 text-accent" : "bg-bg text-muted"
              }`}
            >
              {t.count}
            </span>
          </Link>
        ))}
      </nav>
      <p className="mt-2 text-[13px] text-muted">
        {kind === "posting"
          ? "공고만 올리기: 기관이 공고만 올린 것. 공고를 검토해 승인하면 채용정보에 올라가고, 강사는 강사잇다에서 지원해요. 강사 추천은 하지 않아요."
          : kind === "offer"
            ? "의뢰: 강사잇다에 맡긴 것. 강사잇다가 공고를 올려 모집하고, 필요하면 강사를 추천해 주세요."
            : "의뢰는 강사잇다가 모집을 맡고, 공고만 올리기는 기관이 쓴 공고를 승인만 하면 돼요."}
      </p>

      <div className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
        {chips.map((c) => (
          <Link
            key={c.label}
            href={c.href}
            aria-current={c.active ? "true" : undefined}
            className={`flex h-9 shrink-0 items-center rounded-badge px-4 text-[14px] font-semibold ${
              c.active ? "bg-ink text-white" : "bg-bg text-muted hover:text-ink"
            }`}
          >
            {c.label}
          </Link>
        ))}
      </div>

      <p className="mt-4 text-sm text-muted">
        <span className="nums font-semibold text-ink">{shown.length}</span>건 · 최근에 받은 순
      </p>

      {shown.length === 0 ? (
        <p className="mt-3 rounded-card border border-line bg-white p-5 text-center text-sm text-muted">
          {filter || kind ? `조건에 맞는 의뢰가 없어요.` : "아직 받은 의뢰가 없어요."}
        </p>
      ) : (
        <ul className="mt-3 flex flex-col gap-3">
          {shown.map((r) => {
            const m = matchCounts.get(r.id);
            const posting = postings.get(r.id);
            return (
              <RequestCard key={r.id} request={r} today={today} posting={posting} feedback={feedbacks.get(r.id)} showKind>
                <div className="mt-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                  <div className="md:w-[360px]">
                    <RequestStatusButtons id={r.id} status={r.status} />
                  </div>
                  <Link
                    href={`/admin/requests/${r.id}`}
                    className="flex h-11 items-center justify-center gap-2 rounded-control bg-brand/10 px-4 text-[14px] font-semibold text-brand hover:bg-brand/15"
                  >
                    추천 강사 관리
                    <span className="nums font-medium text-brand/80">
                      {m
                        ? `${m.total}명${m.applied ? ` · 지원 ${m.applied}` : ""}${m.chosen ? ` · 기관 선택 ${m.chosen}` : ""}${m.confirmed ? ` · 확정 ${m.confirmed}` : ""}`
                        : "아직 없음"}
                    </span>
                    →
                  </Link>
                </div>
              </RequestCard>
            );
          })}
        </ul>
      )}
    </AdminShell>
  );
}
