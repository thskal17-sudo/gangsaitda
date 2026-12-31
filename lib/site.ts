/**
 * 사이트 곳곳에 보여주는 운영 정보. 바뀌면 여기만 고친다.
 */

/**
 * 사이트 대표 주소. 공유 미리보기(app/layout.tsx)와 비밀번호 재설정 메일 링크가 이 주소를 쓴다.
 * gangsaitda.com 으로 들어오면 Vercel 이 www 로 넘긴다. Supabase → Authentication → URL Configuration 의 Site URL 과 같아야 한다.
 */
export const SITE_URL = "https://www.gangsaitda.com";

/** 홈 첫 화면에 보여주는 함께하는 강사 수. 손으로 고친다 (예: "200+", "300+"). */
export const INSTRUCTOR_COUNT_LABEL = "780+";

/**
 * 홈 첫 화면에 보여주는 공고 수집처 수 (지역 수집기 5곳의 config/sources.yaml 중 수집 중인 게시판 수, 2026-12-21 738곳).
 * 손으로 고친다 (예: "700", "800"). 화면에는 "700곳 넘는 곳" 으로 나온다.
 */
export const SOURCE_COUNT_LABEL = "700";

/**
 * 홈 첫 화면 검색칸 아래 '인기 키워드'. 누르면 그 말로 공고를 검색한다 (/jobs?q=…). 손으로 고친다 (계절마다 바꾸기 좋음).
 * 빈 목록이면 줄이 나오지 않는다.
 */
export const POPULAR_KEYWORDS: string[] = ["늘봄학교", "방과후", "코딩", "노인복지관", "미술", "체육", "요가", "영어"];

/**
 * 운영자 정보. 사이트 맨 아래(푸터)에 공개된다.
 * 값이 null 인 항목은 화면에 나오지 않는다 (신고번호가 나오면 여기에 적는다).
 */
export const OPERATOR = {
  /** 상호 */
  name: "한국엑스퍼트교육원",
  /** 대표자 */
  representative: "박서현",
  /** 주소 */
  address: "부산광역시 북구 낙동대로 1694번길 4 3층",
  /** 사업자등록번호 */
  businessNumber: "169-10-02403",
  /** 통신판매업 신고번호 (예: 제 2026-부산북구-0000 호) */
  mailOrderNumber: "제 2026-부산북구-0455호" as string | null,
  /** 직업정보제공사업 신고번호 (예: 부산북부 제2026-0호) */
  jobInfoNumber: "J1302020260003 (부산북부지청)" as string | null,
  /** 이메일 (임시) */
  email: "thskal17@gmail.com",
};

/**
 * 카카오톡 채널 '강사잇다'(검색용 아이디 강사잇다) 1:1 채팅 주소. 누르면 채널 소개를 거치지 않고 바로 채팅방이 열린다.
 * 화면 오른쪽 아래 '카톡 문의' 버튼(components/kakao-chat-button.tsx)과 사이트 맨 아래에 쓴다.
 * 채널 관리자센터(center-pf.kakao.com) → 관리 → 상세 설정의 '채팅 URL'. 1:1 채팅이 '사용'이어야 열린다.
 */
export const KAKAO_CHAT_URL = "https://pf.kakao.com/_EEneX/chat";

/**
 * 사이트 맨 아래 SNS 아이콘 (components/site-footer.tsx). 누르면 새 창으로 열린다.
 * 주소가 빈 칸("")이면 그 아이콘은 보이지 않는다. 계정이 생기거나 바뀌면 이 목록만 고치면 된다.
 */
export const SOCIAL_LINKS: { key: "instagram" | "threads" | "blog" | "kakao"; label: string; href: string }[] = [
  { key: "instagram", label: "인스타그램", href: "https://www.instagram.com/gangsaitda" },
  { key: "threads", label: "스레드", href: "https://www.threads.com/@gangsaitda" },
  { key: "blog", label: "네이버 블로그", href: "https://blog.naver.com/gangsaitda_" },
  { key: "kakao", label: "카카오톡 채널", href: "https://pf.kakao.com/_EEneX" },
];

/** 서비스 이용약관(/terms)에 들어가는 값 */
export const TERMS = {
  /** 시행일. 약관을 고치면 새 시행일로 바꾸고, 시행 7일 전(회원에게 불리한 변경은 30일 전)부터 사이트에 알린다. */
  effectiveDate: "2026년 10월 29일",
};

/** 개인정보처리방침(/privacy)에 들어가는 값 */
export const PRIVACY = {
  /** 개인정보 보호책임자 (대표자가 맡음) */
  officer: `${OPERATOR.representative} (대표자)`,
  /** 보호책임자 연락처 */
  officerEmail: OPERATOR.email,
  /** 시행일 */
  effectiveDate: "2026년 10월 19일",
  /**
   * 회원 정보가 저장되는 Supabase 데이터베이스의 위치 (Supabase → Project Settings → General → Region).
   * 사이트 서버(Vercel)도 같은 곳에서 돈다 (vercel.json 의 regions).
   */
  databaseRegion: "대한민국 (서울)",
};
