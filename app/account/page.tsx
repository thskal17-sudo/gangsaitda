import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { DeadlineBadge } from "@/components/job-card";
import LogoutRow from "@/components/mypage-logout";
import { daysBetween, todayInSeoul } from "@/lib/date";
import { MATCH_STATUS_STYLE } from "@/lib/match-status";
import { getCurrentMember, getMemberType } from "@/lib/member";
import { type MyMatch, getMyMatches, isFinished } from "@/lib/my-matches";
import { type MyRequest, getMyRequests, requestProgress } from "@/lib/my-requests";
import { getMyProfile } from "@/lib/profile";
import { type SavedJob, getMySavedJobs } from "@/lib/saved-jobs";
import { getMySmsConsent } from "@/lib/sms-consent";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "마이페이지", robots: { index: false, follow: false } };

/** '할 일'에 보여 줄 곧 마감되는 관심 공고: 며칠 안에 마감 */
const SOON_DAYS = 7;

/**
 * 마이페이지 (회원만) — 한눈에 보는 대시보드. 위쪽 띠의 [마이페이지] 버튼으로 들어온다.
 *   ① 남색 요약 띠: 주황 동그라미(강사: 가장 가까운 관심 공고 마감 D-day / 기관: 보낸 의뢰 수) + 인사·다음 할 일 + 숫자 네 칸
 *   ② 왼쪽 '할 일': 강사는 프로필 등록·곧 마감되는 관심 공고·진행 중인 지원/추천, 기관은 최근 의뢰와 진행 상황
 *   ③ 오른쪽 '바로가기': 메뉴 + 로그아웃 (휴대폰·태블릿만. PC 는 왼쪽 마이페이지 메뉴가 대신한다 — app/account/layout.tsx)
 * 새 정보는 없고, 이미 있는 정보를 한곳에 모았다. 휴대폰은 위에서 아래로 쌓인다.
 * 회원 종류를 아직 모르면(SQL 실행 전) 강사 화면을 보여 준다 (가입할 때 기본 종류가 강사).
 * 회원 탈퇴는 지금처럼 사이트 맨 아래 링크에 둔다.
 */
export default async function MyPage() {
  await connection();
  const member = await getCurrentMember();
  if (!member) redirect("/login?next=/account");
  const memberType = await getMemberType();
  const isOrg = memberType === "기관";
  const today = todayInSeoul();

  const supabase = await createClient();
  const { data } = await supabase.from("members").select("name").eq("id", member.id).maybeSingle();
  const name = (data as { name: string } | null)?.name;
  const sms = await getMySmsConsent(member.id);
  const smsText = sms ? (sms.agreed ? "받음" : "받지 않음") : "-";
  const hello = name ? `${name} ${isOrg ? "담당자님" : "강사님"}, 안녕하세요` : "안녕하세요";

  return (
    <section>
      <h1 className="text-[26px] font-bold leading-snug tracking-tight md:text-[30px]">마이페이지</h1>
      {isOrg ? (
        <OrgDashboard hello={hello} smsText={smsText} />
      ) : (
        <TeacherDashboard hello={hello} smsText={smsText} today={today} memberId={member.id} />
      )}
    </section>
  );
}

/* ───────────── 강사 회원 ───────────── */

async function TeacherDashboard({ hello, smsText, today, memberId }: { hello: string; smsText: string; today: string; memberId: string }) {
  const [saved, matches, profile] = await Promise.all([getMySavedJobs(today), getMyMatches(), getMyProfile(memberId)]);
  const savedJobs = saved ?? [];
  const ongoing = (matches ?? []).filter((m) => !isFinished(m));
  // 아직 '지원했어요'를 안 누른, 마감 전 관심 공고 (마감 가까운 순)
  const open = savedJobs
    .filter((j) => !j.appliedDate && daysBetween(today, j.deadline) >= 0)
    .sort((a, b) => a.deadline.localeCompare(b.deadline));
  const nearest = open[0];
  const soon = open.filter((j) => daysBetween(today, j.deadline) <= SOON_DAYS).slice(0, 5);

  const left = nearest ? daysBetween(today, nearest.deadline) : null;
  return (
    <>
      <SummaryBand
        ring={left === null ? `${savedJobs.length}` : left === 0 ? "D-day" : `D-${left}`}
        ringLabel={left === null ? "관심 공고" : "가까운 마감"}
        hello={hello}
        lead={
          nearest ? (
            <>
              관심 공고 <b className="font-bold text-white">&lsquo;{nearest.title}&rsquo;</b> 마감이 가장 가까워요.
            </>
          ) : savedJobs.length > 0 ? (
            "마감 전인 관심 공고는 모두 지원 기록을 남겼어요."
          ) : (
            "공고에서 ☆를 눌러 관심 공고를 담아 보세요. 마감이 가까우면 여기서 알려 드려요."
          )
        }
        action={nearest ? { href: `/jobs/${nearest.jobId}`, label: "공고 보기" } : { href: "/jobs", label: "공고 둘러보기" }}
        stats={[
          { label: "관심 공고", value: `${savedJobs.length}건` },
          { label: "지원·추천 진행 중", value: `${ongoing.length}건` },
          { label: "내 프로필", value: profile ? "등록함" : "등록 전", accent: !profile },
          { label: "문자 수신", value: smsText },
        ]}
      />

      <div className="mt-5 grid gap-5 md:mt-6 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] md:gap-6 lg:grid-cols-1">
        <Panel title="할 일">
          {!profile && (
            <TodoRow
              href="/account/profile"
              accent
              title="내 프로필을 등록해 주세요"
              sub="등록하면 기관 의뢰가 왔을 때 운영자가 골라 추천해 드려요"
              right={<span className="text-[13px] font-bold text-accent">등록하기 →</span>}
            />
          )}
          {soon.map((job) => (
            <SavedRow key={job.jobId} job={job} today={today} />
          ))}
          {ongoing.slice(0, 3).map((m) => (
            <MatchRow key={m.id} match={m} />
          ))}
          {profile && soon.length === 0 && ongoing.length === 0 && (
            <p className="py-6 text-center text-[14px] text-muted">
              지금은 챙길 일이 없어요.{" "}
              <Link href="/jobs" className="font-semibold text-brand hover:underline">
                새 공고 둘러보기 →
              </Link>
            </p>
          )}
        </Panel>

        {/* PC 에서는 왼쪽 마이페이지 메뉴(app/account/layout.tsx)가 같은 일을 하므로 숨긴다 */}
        <Panel title="바로가기" className="lg:hidden">
          <ShortcutRow href="/account/applications" label="관심 공고" info={`${savedJobs.length}건`} />
          <ShortcutRow href="/account/applications?tab=progress" label="지원·추천 현황" info={`진행 중 ${ongoing.length}건`} />
          <ShortcutRow href="/account/profile" label="내 프로필" info={profile ? "등록함" : "등록 전"} infoTone={profile ? undefined : "text-accent"} />
          <ShortcutRow href="/account/sms" label="문자 수신 설정" info={smsText} />
          <div className="-mx-5 border-t border-line md:-mx-6 md:[&_button]:px-6">
            <LogoutRow />
          </div>
        </Panel>
      </div>
    </>
  );
}

function SavedRow({ job, today }: { job: SavedJob; today: string }) {
  return (
    <TodoRow
      href={`/jobs/${job.jobId}`}
      title={job.title}
      sub={`${job.organization} · ${job.region} · 관심 공고`}
      right={<DeadlineBadge daysLeft={daysBetween(today, job.deadline)} soft />}
    />
  );
}

function MatchRow({ match: m }: { match: MyMatch }) {
  return (
    <TodoRow
      href="/account/applications?tab=progress"
      title={m.jobTitle ?? m.subject}
      sub={`${m.applied ? "직접 지원" : "운영자 추천"} · ${m.orgName ?? m.orgType} · ${m.region}`}
      right={<span className={`shrink-0 rounded-badge px-2.5 py-1 text-[12px] leading-none font-bold ${MATCH_STATUS_STYLE[m.status]}`}>{m.status}</span>}
    />
  );
}

/* ───────────── 기관 회원 ───────────── */

async function OrgDashboard({ hello, smsText }: { hello: string; smsText: string }) {
  const requests: MyRequest[] = await getMyRequests().catch(() => []);
  const active = requests.filter((r) => r.status !== "완료");
  const latest = requests[0];
  const matchTotal = requests.reduce((sum, r) => sum + r.matchCount, 0);
  const confirmedTotal = requests.reduce((sum, r) => sum + r.confirmedCount, 0);

  return (
    <>
      <SummaryBand
        ring={`${requests.length}`}
        ringLabel="보낸 의뢰"
        hello={hello}
        lead={
          latest ? (
            <>
              최근 의뢰 <b className="font-bold text-white">&lsquo;{latest.subject}&rsquo;</b> · {requestProgress(latest).text}
            </>
          ) : (
            "강사가 필요하면 의뢰서를 보내 주세요. 진행 상황을 여기서 한눈에 볼 수 있어요."
          )
        }
        action={latest ? { href: `/account/requests/${latest.id}`, label: "의뢰 보기" } : { href: "/request", label: "강사섭외 의뢰하기" }}
        stats={[
          { label: "보낸 의뢰", value: `${requests.length}건` },
          { label: "진행 중", value: `${active.length}건` },
          { label: "추천 강사", value: `${matchTotal}명` },
          { label: "섭외 확정", value: `${confirmedTotal}명` },
        ]}
      />

      <div className="mt-5 grid gap-5 md:mt-6 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] md:gap-6 lg:grid-cols-1">
        <Panel title="최근 의뢰" more={requests.length > 0 ? { href: "/account/requests", label: "전체 보기" } : undefined}>
          {requests.slice(0, 4).map((r) => {
            const progress = requestProgress(r);
            return (
              <TodoRow
                key={r.id}
                href={`/account/requests/${r.id}`}
                title={r.subject}
                sub={`${r.orgName} · ${r.schedule}`}
                right={<span className={`shrink-0 rounded-badge px-2.5 py-1 text-[12px] leading-none font-bold ${progress.className}`}>{progress.text}</span>}
              />
            );
          })}
          {requests.length === 0 && (
            <p className="py-6 text-center text-[14px] text-muted">
              아직 보낸 의뢰가 없어요.{" "}
              <Link href="/request" className="font-semibold text-brand hover:underline">
                강사섭외 의뢰하기 →
              </Link>
            </p>
          )}
        </Panel>

        {/* PC 에서는 왼쪽 마이페이지 메뉴(app/account/layout.tsx)가 같은 일을 하므로 숨긴다 */}
        <Panel title="바로가기" className="lg:hidden">
          <ShortcutRow href="/account/requests" label="내 의뢰" info={`${requests.length}건`} />
          <ShortcutRow href="/request" label="강사섭외 의뢰하기" />
          <ShortcutRow href="/guide" label="활용설명서" />
          <ShortcutRow href="/account/sms" label="문자 수신 설정" info={smsText} />
          <div className="-mx-5 border-t border-line md:-mx-6 md:[&_button]:px-6">
            <LogoutRow />
          </div>
        </Panel>
      </div>
    </>
  );
}

/* ───────────── 공통 조각 ───────────── */

type Stat = { label: string; value: string; accent?: boolean };

/** ① 남색 요약 띠: 주황 동그라미 + 인사·한 줄 안내·버튼 + 숫자 네 칸(위에 주황 선) */
function SummaryBand({
  ring,
  ringLabel,
  hello,
  lead,
  action,
  stats,
}: {
  ring: string;
  ringLabel: string;
  hello: string;
  lead: ReactNode;
  action: { href: string; label: string };
  stats: Stat[];
}) {
  return (
    <div className="mt-5 rounded-card bg-brand px-5 py-6 text-white md:mt-6 md:px-9 md:py-8">
      <div className="grid gap-6 md:gap-7">
        <div className="flex items-center gap-5 md:gap-7">
          <div className="flex size-[104px] shrink-0 flex-col items-center justify-center rounded-full border-[12px] border-accent md:size-[148px] md:border-[16px]">
            <span className="nums text-[24px] leading-none font-black md:text-[36px]">{ring}</span>
            <span className="mt-1 text-[10px] font-semibold text-white/70 md:text-[12px]">{ringLabel}</span>
          </div>
          <div className="min-w-0">
            <p className="text-[18px] leading-snug font-bold tracking-tight md:text-[24px]">{hello}</p>
            <p className="mt-1.5 text-[13px] leading-relaxed text-white/75 md:text-[15px]">{lead}</p>
            <Link
              href={action.href}
              className="mt-3 inline-flex h-10 items-center rounded-control bg-white px-4 text-[14px] font-bold text-brand transition-colors hover:bg-white/90 md:mt-4 md:h-11 md:px-5"
            >
              {action.label}
            </Link>
          </div>
        </div>
        <dl className="grid grid-cols-2 gap-x-5 gap-y-4 md:grid-cols-4 md:gap-x-6">
          {stats.map((s) => (
            <div key={s.label} className="border-t-[3px] border-accent pt-2">
              <dt className="text-[12px] text-white/70 md:text-[13px]">{s.label}</dt>
              <dd className={`nums mt-0.5 text-[20px] leading-tight font-black md:text-[26px] ${s.accent ? "text-[#FFB27A]" : ""}`}>{s.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}

/** 흰 카드 한 칸 (제목 + 얇은 선으로 나눈 줄들) */
function Panel({ title, more, className = "", children }: { title: string; more?: { href: string; label: string }; className?: string; children: ReactNode }) {
  return (
    <section className={`rounded-card border border-line bg-white px-5 pt-5 pb-1 md:px-6 md:pt-6 ${className}`}>
      <div className="flex items-center justify-between gap-3 border-b-2 border-ink pb-3">
        <h2 className="text-[18px] font-bold tracking-tight text-ink md:text-[20px]">{title}</h2>
        {more && (
          <Link href={more.href} className="text-[13px] font-semibold text-muted hover:text-brand">
            {more.label} →
          </Link>
        )}
      </div>
      <div className="[&>*+*]:border-t [&>*+*]:border-line">{children}</div>
    </section>
  );
}

/** 할 일 한 줄: 제목 · 작은 설명 · 오른쪽 표시 */
function TodoRow({ href, title, sub, right, accent = false }: { href: string; title: string; sub: string; right: ReactNode; accent?: boolean }) {
  return (
    <Link href={href} className="group flex items-center gap-3 py-3.5">
      <span className="min-w-0 flex-1">
        <span className={`line-clamp-1 text-[15px] font-bold tracking-tight md:text-[16px] ${accent ? "text-accent" : "text-ink group-hover:text-brand"}`}>{title}</span>
        <span className="mt-0.5 line-clamp-1 text-[13px] text-muted">{sub}</span>
      </span>
      {right}
    </Link>
  );
}

/** 바로가기 한 줄 */
function ShortcutRow({ href, label, info, infoTone }: { href: string; label: string; info?: string; infoTone?: string }) {
  return (
    <Link href={href} className="group flex min-h-[52px] items-center gap-3 py-3">
      <span className="min-w-0 flex-1 text-[15px] font-semibold text-ink group-hover:text-brand md:text-[16px]">{label}</span>
      {info && <span className={`nums shrink-0 text-[14px] font-semibold ${infoTone ?? "text-brand"}`}>{info}</span>}
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-4 w-4 shrink-0 text-muted" aria-hidden="true">
        <path d="m9 6 6 6-6 6" />
      </svg>
    </Link>
  );
}
