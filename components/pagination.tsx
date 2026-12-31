import Link from "next/link";
import type { ReactNode } from "react";

/** 한 번에 보여 주는 페이지 번호 수 (390px 휴대폰에서 '처음 ‹ 1 2 3 4 5 › 마지막'이 한 줄에 들어가게) */
const WINDOW = 5;

/** 칸 하나: 높이 36px(PC 40px), 지금 페이지·버튼 모두 같은 크기 */
const ITEM = "flex h-9 min-w-9 items-center justify-center rounded-[10px] px-2 text-[14px] md:h-10 md:min-w-10 md:text-[15px]";
const LINK = `${ITEM} text-[#4E5968] transition-colors hover:bg-bg`;

/** 처음·이전·다음·마지막. 갈 곳이 없으면(href = null) 흐리게만 보인다 */
function Step({ href, label, children }: { href: string | null; label: string; children: ReactNode }) {
  return href ? (
    <Link href={href} aria-label={label} className={LINK}>
      {children}
    </Link>
  ) : (
    <span aria-hidden="true" className={`${ITEM} text-muted/40`}>
      {children}
    </span>
  );
}

/** 주소의 ?page= 값 → 1 이상의 페이지 번호. 없거나 이상하면 1 */
export function parsePageParam(value: string | string[] | undefined): number {
  const raw = Array.isArray(value) ? value[0] : value;
  const page = Number(raw);
  return Number.isSafeInteger(page) && page >= 1 ? page : 1;
}

/**
 * 페이지 넘기기: [처음] ‹ 1 2 3 4 5 › [마지막]. 지금 페이지는 남색 칸.
 * 누르면 주소에 ?page=2 가 붙는다 (1페이지는 page 를 뗀다). 지역·검색어 같은 다른 주소 값은 keepParams 로 남긴다.
 * 페이지가 하나뿐이면 아무것도 그리지 않는다.
 */
export default function Pagination({
  page,
  totalPages,
  basePath,
  keepParams = {},
}: {
  /** 지금 페이지 (1부터) */
  page: number;
  totalPages: number;
  /** 눌렀을 때 갈 화면 (예: "/jobs") */
  basePath: string;
  /** 같이 남겨야 하는 주소 값 (예: { region: "부산", q: "수영" }) */
  keepParams?: Record<string, string>;
}) {
  if (totalPages <= 1) return null;

  const hrefOf = (target: number) => {
    const params = new URLSearchParams(keepParams);
    if (target > 1) params.set("page", String(target));
    const query = params.toString();
    return query ? `${basePath}?${query}` : basePath;
  };

  // 지금 페이지를 가운데에 두고 WINDOW 개 (처음·끝 근처에서는 한쪽으로 붙인다)
  const start = Math.max(1, Math.min(page - Math.floor(WINDOW / 2), totalPages - WINDOW + 1));
  const numbers = Array.from({ length: Math.min(WINDOW, totalPages) }, (_, i) => start + i);

  return (
    <nav aria-label="페이지" className="mt-8 flex justify-center md:mt-10">
      <ul className="flex items-center gap-0.5 md:gap-1">
        <li>
          <Step href={page === 1 ? null : hrefOf(1)} label="처음 페이지">
            <span className="font-medium">처음</span>
          </Step>
        </li>
        <li>
          <Step href={page === 1 ? null : hrefOf(page - 1)} label="이전 페이지">
            <span aria-hidden="true">‹</span>
          </Step>
        </li>
        {numbers.map((n) => (
          <li key={n}>
            {n === page ? (
              <span aria-current="page" className={`${ITEM} nums bg-brand font-bold text-white`}>
                {n}
              </span>
            ) : (
              <Link href={hrefOf(n)} aria-label={`${n}페이지`} className={`${LINK} nums font-medium`}>
                {n}
              </Link>
            )}
          </li>
        ))}
        <li>
          <Step href={page === totalPages ? null : hrefOf(page + 1)} label="다음 페이지">
            <span aria-hidden="true">›</span>
          </Step>
        </li>
        <li>
          <Step href={page === totalPages ? null : hrefOf(totalPages)} label="마지막 페이지">
            <span className="font-medium">마지막</span>
          </Step>
        </li>
      </ul>
    </nav>
  );
}
