-- 강사잇다 · 안내 메일 보내기 열쇠 (Resend API 키)를 관리자 화면에서 넣기
-- Supabase SQL Editor 에 통째로 붙여넣고 Run 을 한 번 누릅니다. 여러 번 실행해도 괜찮습니다.
--
-- 왜: 공고 승인·반려 안내 메일(lib/posting-mail.ts)은 Resend 열쇠가 있어야 보냅니다.
--     Vercel 환경 변수 RESEND_API_KEY 에 넣기 어려울 때, 관리자 화면 '메일 설정'(/admin/mail)에서 넣으면 이 표에 보관합니다.
--     (Vercel 환경 변수가 있으면 그것을 먼저 씁니다.)
-- 사이트 서버(service_role)만 읽고 씁니다. 회원·비회원·관리자 화면 모두 직접 읽을 수 없고, 저장한 열쇠는 화면에 다시 보이지 않습니다.

create table if not exists public.mail_settings (
  id              integer primary key default 1 check (id = 1),  -- 항상 한 줄
  resend_api_key  text not null check (resend_api_key ~ '^re_[A-Za-z0-9_]{10,200}$'),
  updated_at      timestamptz not null default now()
);

comment on table public.mail_settings is '안내 메일 보내기 열쇠 (Resend API 키, 관리자 화면에서 입력). 사이트 서버만 읽고 쓴다.';

alter table public.mail_settings enable row level security;
revoke all on public.mail_settings from public, anon, authenticated;
grant all on public.mail_settings to service_role;
-- 읽기 규칙(policy)을 하나도 만들지 않으므로 service_role 말고는 아무도 못 읽는다.

-- Supabase에게 새 표가 생겼다고 알리기 (이게 없으면 'schema cache' 오류가 날 수 있음)
notify pgrst, 'reload schema';

select '메일 설정 준비 완료' as 결과;
