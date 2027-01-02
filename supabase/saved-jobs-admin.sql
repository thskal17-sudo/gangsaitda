-- 강사잇다 · 관리자도 관심 공고(☆)를 담을 수 있게 (2027-01-01)
-- saved-jobs.sql 을 이미 실행했다면, 이것만 Supabase SQL Editor 에 붙여넣고 Run 을 한 번 누릅니다.
-- 여러 번 실행해도 괜찮습니다.
--
-- - 지금까지: 관심 공고는 강사 회원만 담을 수 있었다.
-- - 바꾼 뒤: 강사 회원 + 관리자(admins 표에 있는 계정)는 회원 종류와 상관없이 담을 수 있다.
--   (운영하면서 강사 화면을 직접 확인하려고. 다른 기관 회원은 그대로 못 담는다)
-- - 읽기·지원했어요 표시·빼기는 원래대로 '본인 줄만'.

drop policy if exists "강사 회원은 관심 공고를 담는다" on public.saved_jobs;
create policy "강사 회원은 관심 공고를 담는다"
  on public.saved_jobs for insert to authenticated
  with check (member_id = (select auth.uid())
              and (exists (select 1 from public.members m where m.id = (select auth.uid()) and m.member_type = '강사')
                   or (select public.is_admin())));
