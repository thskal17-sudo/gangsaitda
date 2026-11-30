-- 강사잇다 · 공지사항 (운영자가 관리자 화면 '공지사항'에서 쓰고, 누구나 /notices 에서 읽음)
-- Supabase SQL Editor 에 통째로 붙여넣고 Run 을 한 번 누릅니다. 여러 번 실행해도 괜찮습니다.
-- 다시 실행해도 이미 쓴 공지는 그대로 남습니다.

-- 1) 표 만들기 ------------------------------------------------------------
create table if not exists public.notices (
  id          bigint generated always as identity primary key,
  title       text not null check (char_length(title) between 1 and 100),   -- 제목 (100자까지)
  body        text not null check (char_length(body) between 1 and 5000),   -- 내용 (5000자까지, 줄바꿈 그대로 보임)
  created_at  timestamptz not null default now(),                           -- 올린 시각 (목록 순서와 날짜)
  updated_at  timestamptz not null default now()                            -- 마지막으로 고친 시각
);

create index if not exists notices_created_idx on public.notices (created_at desc);

-- 2) 읽기·쓰기 규칙 ------------------------------------------------------
-- 공지라 누구나 읽는다. 쓰기·고치기·지우기는 관리자만.
alter table public.notices enable row level security;

drop policy if exists "누구나 공지를 읽는다" on public.notices;
create policy "누구나 공지를 읽는다" on public.notices
  for select to anon, authenticated
  using (true);

drop policy if exists "관리자는 공지를 쓴다" on public.notices;
create policy "관리자는 공지를 쓴다" on public.notices
  for insert to authenticated
  with check ((select public.is_admin()));

drop policy if exists "관리자는 공지를 고친다" on public.notices;
create policy "관리자는 공지를 고친다" on public.notices
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "관리자는 공지를 지운다" on public.notices;
create policy "관리자는 공지를 지운다" on public.notices
  for delete to authenticated
  using ((select public.is_admin()));

revoke all on public.notices from anon, authenticated;
grant select on public.notices to anon, authenticated;
grant insert, update, delete on public.notices to authenticated;

-- Supabase에게 새 표가 생겼다고 알리기 (이게 없으면 'schema cache' 오류가 날 수 있음)
notify pgrst, 'reload schema';

select count(*) as 지금_공지_수 from public.notices;
