-- 강사잇다 · 기관 '공고만 올리기' (예전 이름 '직접 구인'): 의뢰 없이 모집 공고만 올리기 (운영자 승인 뒤 게시)
-- request-postings.sql, request-feedback.sql, member-type.sql 을 먼저 실행한 뒤, Supabase SQL Editor 에 붙여넣고 Run 을 한 번 누릅니다.
-- 여러 번 실행해도 괜찮습니다.
--
-- 기관이 강사를 구하는 길은 두 가지입니다.
--   ① 직접 구인 (kind = '직접'): 기관 담당자가 모집 공고를 직접 쓴다 → 운영자가 승인하면 채용정보에 게시 → 강사가 강사잇다에서 지원
--                               → 기관이 '내 의뢰'에서 지원자 프로필을 보고 고른다.
--   ② 의뢰     (kind = '의뢰'): 기관은 의뢰서만 보낸다 → 강사잇다가 공고를 써서 모집 (다음 단계에서 '기관 승인 뒤 자동 게시').
-- 직접 구인도 같은 의뢰 표(instructor_requests)에 한 줄을 만들어 두어, 공고 검토·지원·추천·확정·만족도를 그대로 쓴다.

-- 1) 의뢰 표에 '종류' 칸 ----------------------------------------------------------------
alter table public.instructor_requests
  add column if not exists kind text not null default '의뢰' check (kind in ('의뢰', '직접'));
comment on column public.instructor_requests.kind is '의뢰 = 강사잇다에 맡김 / 직접 = 기관이 모집 공고를 직접 올림 (운영자 승인 뒤 게시)';

-- 2) 기관 담당자: 직접 구인 공고 내기 (의뢰 한 줄 + 모집 공고 '검토 중'을 한 번에) ---------------
create or replace function public.create_direct_posting(
  p_org_name       text,
  p_org_type       text,
  p_region         text,
  p_contact_name   text,
  p_contact_phone  text,
  p_contact_email  text,
  p_subject        text,
  p_schedule       text,
  p_target         text,
  p_headcount      integer,
  p_budget         text,
  p_title          text,
  p_deadline       date,
  p_description    text,
  p_qualifications text default null,
  p_documents      text default null
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  me     uuid := (select auth.uid());
  new_id bigint;
begin
  if me is null then
    raise exception '로그인이 필요합니다' using errcode = '42501';
  end if;
  if not exists (select 1 from public.members m where m.id = me and m.member_type = '기관') then
    raise exception '기관 담당자 회원만 모집 공고를 올릴 수 있어요' using errcode = '42501';
  end if;
  if p_deadline is null or p_deadline < (now() at time zone 'Asia/Seoul')::date then
    raise exception '마감일은 오늘 이후여야 합니다' using errcode = '22023';
  end if;

  insert into public.instructor_requests
    (org_name, org_type, region, contact_name, contact_phone, contact_email,
     subject, schedule, target, headcount, budget, requester_id, kind)
  values
    (btrim(p_org_name), p_org_type, btrim(p_region), btrim(p_contact_name), regexp_replace(p_contact_phone, '\D', '', 'g'), btrim(p_contact_email),
     btrim(p_subject), btrim(p_schedule), nullif(btrim(coalesce(p_target, '')), ''), p_headcount, nullif(btrim(coalesce(p_budget, '')), ''), me, '직접')
  returning id into new_id;

  insert into public.request_postings (request_id, title, deadline, description, qualifications, documents)
  values (new_id, btrim(p_title), p_deadline, btrim(p_description),
          nullif(btrim(coalesce(p_qualifications, '')), ''), nullif(btrim(coalesce(p_documents, '')), ''));

  return new_id;
end;
$$;

revoke execute on function public.create_direct_posting(text, text, text, text, text, text, text, text, text, integer, text, text, date, text, text, text) from public, anon;
grant execute on function public.create_direct_posting(text, text, text, text, text, text, text, text, text, integer, text, text, date, text, text, text) to authenticated;

-- 3) 담당자 '내 의뢰' 목록에 종류 함께 주기 (request-feedback.sql 의 my_requests + kind) ----------
drop function if exists public.my_requests();
create function public.my_requests()
returns table (
  id bigint, created_at timestamptz, status text,
  org_name text, org_type text, region text, subject text, schedule text,
  target text, headcount integer, budget text, message text,
  verified boolean, more_requested boolean, more_note text,
  match_count integer, chosen_count integer, confirmed_count integer,
  posting_status text, posting_job_id bigint, posting_closed boolean,
  feedback_rating integer,
  kind text
)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, r.created_at, r.status,
         r.org_name, r.org_type, r.region, r.subject, r.schedule,
         r.target, r.headcount, r.budget, r.message,
         r.org_verified_at is not null, r.more_requested_at is not null, r.more_note,
         -- 기관 확인 전에는 추천 수도 알려 주지 않는다
         case when r.org_verified_at is null then 0 else (select count(*)::int from public.request_matches m where m.request_id = r.id) end,
         case when r.org_verified_at is null then 0 else (select count(*)::int from public.request_matches m where m.request_id = r.id and m.org_chosen_at is not null) end,
         case when r.org_verified_at is null then 0 else (select count(*)::int from public.request_matches m where m.request_id = r.id and m.status = '확정') end,
         p.status, p.job_id, p.closed_at is not null,
         f.rating,
         r.kind
  from public.instructor_requests r
  left join public.request_postings p on p.request_id = r.id
  left join public.request_feedback f on f.request_id = r.id
  where r.requester_id = (select auth.uid())
  order by r.id desc;
$$;
revoke execute on function public.my_requests() from public, anon;
grant execute on function public.my_requests() to authenticated;

-- Supabase에게 바뀐 표·새 함수를 알리기
notify pgrst, 'reload schema';

-- 이 줄이 결과 칸에 보이면 끝난 것입니다.
select '직접 구인 준비 완료' as 결과,
       count(*) filter (where kind = '직접') as 직접_구인,
       count(*) filter (where kind = '의뢰') as 의뢰
from public.instructor_requests;
