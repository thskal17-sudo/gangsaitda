import Link from "next/link";
import type { ReactNode } from "react";
import type { MemberType } from "@/lib/auth-schema";
import { KAKAO_CHAT_URL, OPERATOR, SOCIAL_LINKS } from "@/lib/site";

/**
 * 사이트 맨 아래. 운영자 정보(lib/site.ts 의 OPERATOR)와, 회원에게만 내 화면·'회원 탈퇴' 링크를 보여준다.
 * 강사 회원은 '내 프로필', 기관 회원은 '내 의뢰' (종류를 모르면 둘 다).
 */
export default function SiteFooter({ isMember, memberType }: { isMember: boolean; memberType: MemberType | null }) {
  const o = OPERATOR;

  return (
    <footer className="mt-12 border-t border-line pt-5 pb-16 text-[13px] leading-relaxed text-muted md:mt-16 md:pb-20">
      {/* 운영자 정보 + SNS 아이콘 (PC 는 오른쪽, 휴대폰은 아래) */}
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between md:gap-8">
        <address className="flex flex-col gap-1 not-italic">
          <Line items={[o.name, `대표자: ${o.representative}`]} />
          <Line items={[o.address]} />
          <Line
            items={[
              `사업자등록번호: ${o.businessNumber}`,
              o.mailOrderNumber && `통신판매업신고번호: ${o.mailOrderNumber}`,
            ]}
          />
          <Line items={[o.jobInfoNumber && `직업정보제공사업 신고번호: ${o.jobInfoNumber}`]} />
          <Line
            items={[
              <>
                이메일:{" "}
                <a href={`mailto:${o.email}`} className="hover:text-ink hover:underline">
                  {o.email}
                </a>
              </>,
              <>
                문의:{" "}
                <a href={KAKAO_CHAT_URL} target="_blank" rel="noopener noreferrer" className="hover:text-ink hover:underline">
                  카카오톡 채널 &lsquo;강사잇다&rsquo;
                </a>
              </>,
            ]}
          />
        </address>
        <SocialLinks />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <span>© 강사잇다</span>
        <Link href="/notices" className="hover:text-ink hover:underline">
          공지사항
        </Link>
        <Link href="/terms" className="hover:text-ink hover:underline">
          이용약관
        </Link>
        <Link href="/privacy" className="font-semibold text-ink hover:underline">
          개인정보처리방침
        </Link>
        {isMember && (
          <>
            {memberType !== "기관" && (
              <Link href="/account/profile" className="hover:text-ink hover:underline">
                내 프로필
              </Link>
            )}
            {memberType === "강사" && (
              <Link href="/account/applications" className="hover:text-ink hover:underline">
                내 지원 현황
              </Link>
            )}
            {memberType !== "강사" && (
              <>
                <Link href="/account/requests" className="hover:text-ink hover:underline">
                  내 의뢰
                </Link>
                <Link href="/guide" className="hover:text-ink hover:underline">
                  활용설명서
                </Link>
              </>
            )}
            <Link href="/account/sms" className="hover:text-ink hover:underline">
              문자 수신 설정
            </Link>
            <Link href="/account/delete" className="hover:text-ink hover:underline">
              회원 탈퇴
            </Link>
          </>
        )}
      </div>
    </footer>
  );
}

/** 한 줄에 여러 항목을 세로 막대(|)로 나눠 보여준다. 비어 있는 항목은 빼고, 모두 비면 줄을 그리지 않는다. */
function Line({ items }: { items: (ReactNode | null | false | "")[] }) {
  const shown = items.filter(Boolean);
  if (shown.length === 0) return null;
  return (
    <p className="nums flex flex-wrap items-center gap-x-2">
      {shown.map((item, i) => (
        <span key={i} className="flex items-center gap-x-2">
          {i > 0 && (
            <span aria-hidden="true" className="h-3 w-px bg-line" />
          )}
          <span>{item}</span>
        </span>
      ))}
    </p>
  );
}

/** SNS 아이콘 줄 (lib/site.ts 의 SOCIAL_LINKS, 주소가 있는 것만). 누르면 새 창. */
function SocialLinks() {
  const links = SOCIAL_LINKS.filter((l) => l.href);
  if (links.length === 0) return null;
  return (
    <ul aria-label="강사잇다 SNS" className="flex shrink-0 items-center gap-2">
      {links.map((l) => (
        <li key={l.key}>
          <a
            href={l.href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`강사잇다 ${l.label} (새 창)`}
            title={l.label}
            className="group flex size-10 items-center justify-center rounded-full bg-line/70 text-ink/70 transition-colors hover:bg-ink hover:text-white"
          >
            <SocialIcon name={l.key} />
          </a>
        </li>
      ))}
    </ul>
  );
}

/** SNS 아이콘 그림 (20px, 글자색을 따른다) */
function SocialIcon({ name }: { name: (typeof SOCIAL_LINKS)[number]["key"] }) {
  const common = {
    viewBox: "0 0 24 24",
    className: "size-5",
    "aria-hidden": true,
  } as const;
  switch (name) {
    case "instagram":
      return (
        <svg
          {...common}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="3" y="3" width="18" height="18" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" />
        </svg>
      );
    case "threads":
      // @ 모양
      return (
        <svg
          {...common}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="12" r="4" />
          <path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-3.9 7.9" />
        </svg>
      );
    case "blog":
      return (
        <svg {...common} fill="currentColor">
          <rect x="2" y="5" width="20" height="13" rx="3" />
          <text
            x="12"
            y="14.2"
            textAnchor="middle"
            fontSize="7"
            fontWeight="800"
            // 글자는 바탕과 같은 색: 평소 흰색, 마우스를 올리면(아이콘이 흰색이 되면) 진한 색
            className="fill-white group-hover:fill-ink"
            fontFamily="sans-serif"
          >
            blog
          </text>
          <path d="M10 18h4l-2 2.5z" />
        </svg>
      );
    case "kakao":
      // 말풍선 (카카오톡 채널)
      return (
        <svg {...common} fill="currentColor">
          <path d="M12 3.5c-5.25 0-9.5 3.3-9.5 7.39 0 2.63 1.78 4.93 4.46 6.23l-.9 3.3c-.08.3.26.54.52.36l3.92-2.6c.49.06.99.1 1.5.1 5.25 0 9.5-3.3 9.5-7.39C21.5 6.8 17.25 3.5 12 3.5Z" />
        </svg>
      );
  }
}
