-- 강사잇다 · 공고 하나의 지역(구·군까지)을 비회원에게도 내주기 (검색 결과 제목의 지역 꼬리표 '[부산 해운대구] …')
-- Supabase SQL Editor 에 통째로 붙여넣고 Run 을 한 번 누릅니다. 여러 번 실행해도 괜찮습니다.
--
-- 지금까지 비회원은 공고의 번호·제목·권역(부산·울산·경남·경북)만 받았다.
-- 대표님 결정(2026-12-22): 검색에 잘 걸리도록 구·군까지 공개한다. 기관·마감일·지원 방법 등은 지금처럼 회원만 본다.

-- 돌려주는 칸이 바뀌므로 지우고 다시 만든다 (숨긴 공고는 비회원에게 내주지 않는 것은 그대로)
drop function if exists public.job_title(bigint);
create function public.job_title(job_id bigint)
returns table (id bigint, title text, region text)
language sql
stable
security definer
set search_path = ''
as $$
  select j.id, j.title, btrim(d.region)
  from public.jobs j
  join public.job_details d on d.job_id = j.id
  where j.id = job_title.job_id and j.hidden_at is null;
$$;

revoke execute on function public.job_title(bigint) from public;
grant execute on function public.job_title(bigint) to anon, authenticated;

-- Supabase에게 바뀐 함수를 알리기
notify pgrst, 'reload schema';

-- 이 줄이 결과 칸에 보이면 끝난 것입니다.
select '공고 지역 공개 준비 완료' as 결과;
