import Link from "next/link";
import NotFoundCard from "@/components/not-found-card";

/** 관리자 메뉴. group 이 있는 칸 위에 PC 에서만 작은 묶음 이름이 붙는다. */
const MENU = [
  { key: "dashboard", label: "현황", href: "/admin" },
  { key: "jobs", label: "공고 관리", href: "/admin/jobs", group: "공고" },
  { key: "new", label: "공고 등록", href: "/admin/jobs/new" },
  { key: "upload", label: "엑셀로 올리기", href: "/admin/jobs/upload" },
  { key: "requests", label: "강사섭외 의뢰", href: "/admin/requests", group: "사람" },
  { key: "members", label: "회원", href: "/admin/members" },
  { key: "profiles", label: "강사 프로필", href: "/admin/profiles" },
  { key: "ads", label: "광고 관리", href: "/admin/ads", group: "사이트" },
  { key: "notices", label: "공지사항", href: "/admin/notices" },
  { key: "mail", label: "메일 설정", href: "/admin/mail" },
  { key: "kakao", label: "카톡 알림", href: "/admin/kakao" },
  { key: "threads", label: "Threads 게시", href: "/admin/threads" },
] as const;

export type AdminMenuKey = (typeof MENU)[number]["key"];

/**
 * 관리자 화면의 틀. PC 는 왼쪽 메뉴 + 오른쪽 내용, 휴대폰은 위쪽 가로 메뉴(옆으로 밀어서 보기) + 아래 내용.
 */
export default function AdminShell({ active, children }: { active: AdminMenuKey; children: React.ReactNode }) {
  return (
    <div className="md:grid md:grid-cols-[180px_minmax(0,1fr)] md:gap-8">
      <nav aria-label="관리자 메뉴" className="-mx-4 mb-5 overflow-x-auto px-4 md:mx-0 md:mb-0 md:overflow-visible md:px-0">
        <p className="mb-4 hidden text-[18px] font-extrabold tracking-tight text-brand md:block">관리자</p>
        <ul className="flex gap-2 md:flex-col md:gap-1">
          {MENU.map((item) => {
            const isActive = item.key === active;
            const base =
              "flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-control px-4 text-[15px] font-semibold md:h-11 md:w-full";
            return (
              <li key={item.key} className="contents md:block">
                {"group" in item && <p className="mt-4 mb-1 hidden px-4 text-[12px] font-semibold text-muted md:block">{item.group}</p>}
                <Link
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={`${base} ${isActive ? "bg-brand text-white" : "bg-white text-ink hover:bg-line md:bg-transparent"}`}
                >
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** 관리자가 아닌 회원이 관리자 화면 주소로 들어왔을 때 */
export function NotAdminCard() {
  return (
    <NotFoundCard
      title="관리자만 볼 수 있어요"
      description="이 화면은 강사잇다 운영자 전용입니다."
      primary={{ href: "/", label: "홈으로" }}
    />
  );
}
