-- 강사잇다 · '의뢰'의 모집 공고를 강사잇다(운영자)가 쓰고, 기관이 확인하면 자동으로 게시
-- direct-posting.sql 을 먼저 실행한 뒤, Supabase SQL Editor 에 통째로 붙여넣고 Run 을 한 번 누릅니다.
-- 여러 번 실행해도 괜찮습니다.
--
-- 흐름 (의뢰, kind = '의뢰')
--   1) 운영자가 관리자 화면에서 의뢰 내용으로 모집 공고를 써서 [기관에 확인 요청] → 상태 '기관 확인 중' (작성자 '운영자')
--   2) 기관 담당자가 '내 의뢰'에서 확인
--      - [이대로 올려 주세요] → 공고 표(jobs, job_details)에 들어가 채용정보에 바로 게시 → '승인'
--      - [고쳐 주세요] + 메모 → '수정 요청' → 운영자가 고쳐서 다시 확인 요청 ('기관 확인 중')
-- 기관이 직접 쓰는 공고('공고만 올리기', 예전 의뢰에서 기관이 쓴 공고)는 지금처럼 '검토 중' → 운영자 승인 / 반려.

-- 1) 공고 상태에 '기관 확인 중', '수정 요청' 더하기 + 누가 썼는지 -------------------------------
alter table public.request_postings drop constraint if exists request_postings_status_check;
alter table public.request_postings
  add constraint request_postings_status_check check (status in ('검토 중', '승인', '반려', '기관 확인 중', '수정 요청'));

alter table public.request_postings
  add column if not exists written_by text not null default '기관' check (written_by in ('기관', '운영자'));
comment on column public.request_postings.written_by is '기관 = 담당자가 씀(운영자 승인) / 운영자 = 강사잇다가 씀(기관 확인 뒤 자동 게시)';

-- review_note: 반려 사유(운영자 → 기관) 또는 수정 요청 메모(기관 → 운영자)
comment on column public.request_postings.review_note is '반려 사유(운영자가 씀) 또는 수정 요청 메모(기관이 씀)';

-- 2) 운영자: 의뢰의 모집 공고 쓰기·고치기 → '기관 확인 중' ----------------------------------------
create or replace function public.admin_save_posting_draft(
  p_request_id     bigint,
  p_title          text,
  p_deadline       date,
  p_description    text,
  p_qualifications text default null,
  p_documents      text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.instructor_requests%rowtype;
  current_status text;
begin
  if not public.is_admin() then
    raise exception '관리자만 할 수 있습니다' using errcode = '42501';
  end if;
  select * into r from public.instructor_requests where id = p_request_id;
  if r.id is null then
    raise exception '없는 의뢰입니다' using errcode = 'P0002';
  end if;
  if r.kind = '직접' then
    raise exception '공고만 올리기는 기관이 쓴 공고를 승인해 주세요' using errcode = '22023';
  end if;
  if r.org_verified_at is null then
    raise exception '기관 확인을 먼저 해 주세요' using errcode = '22023';
  end if;
  if p_deadline is null or p_deadline < (now() at time zone 'Asia/Seoul')::date then
    raise exception '마감일은 오늘 이후여야 합니다' using errcode = '22023';
  end if;
  select status into current_status from public.request_postings where request_id = p_request_id;
  if current_status = '승인' then
    raise exception '이미 게시된 공고예요. 공고 관리에서 고쳐 주세요' using errcode = '22023';
  end if;

  insert into public.request_postings (request_id, title, deadline, description, qualifications, documents, status, written_by, review_note, submitted_at, reviewed_at)
  values (p_request_id, btrim(p_title), p_deadline, btrim(p_description),
          nullif(btrim(coalesce(p_qualifications, '')), ''), nullif(btrim(coalesce(p_documents, '')), ''),
          '기관 확인 중', '운영자', null, now(), null)
  on conflict (request_id) do update
    set title = excluded.title, deadline = excluded.deadline, description = excluded.description,
        qualifications = excluded.qualifications, documents = excluded.documents,
        status = '기관 확인 중', written_by = '운영자', review_note = null, submitted_at = now(), reviewed_at = null;
end;
$$;
revoke execute on function public.admin_save_posting_draft(bigint, text, date, text, text, text) from public, anon;
grant execute on function public.admin_save_posting_draft(bigint, text, date, text, text, text) to authenticated;

-- 3) 기관 담당자: [이대로 올려 주세요] → 채용정보에 바로 게시 ------------------------------------
create or replace function public.org_approve_posting(p_request_id bigint)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.instructor_requests%rowtype;
  p public.request_postings%rowtype;
  new_id bigint;
begin
  select * into r from public.instructor_requests where id = p_request_id;
  if r.id is null or r.requester_id is distinct from (select auth.uid()) then
    raise exception '내 의뢰가 아닙니다' using errcode = '42501';
  end if;
  select * into p from public.request_postings where request_id = p_request_id;
  if p.request_id is null or p.status <> '기관 확인 중' then
    raise exception '확인할 공고가 없어요. 화면을 새로고침해 주세요' using errcode = '22023';
  end if;
  if r.org_verified_at is null then
    raise exception '기관 확인 뒤에 올릴 수 있어요' using errcode = '22023';
  end if;
  if p.deadline < (now() at time zone 'Asia/Seoul')::date then
    raise exception '마감일이 지났어요. 고쳐 주세요를 눌러 마감일을 알려 주세요' using errcode = '22023';
  end if;

  insert into public.jobs (title, request_id) values (p.title, p_request_id) returning id into new_id;
  insert into public.job_details (job_id, organization, region, deadline, schedule, description, target, headcount, qualifications, documents)
  values (new_id, r.org_name, r.region, p.deadline, r.schedule, p.description, r.target, r.headcount, p.qualifications, p.documents);

  update public.request_postings
  set status = '승인', review_note = null, reviewed_at = now(), job_id = new_id, closed_at = null
  where request_id = p_request_id;
  return new_id;
end;
$$;
revoke execute on function public.org_approve_posting(bigint) from public, anon;
grant execute on function public.org_approve_posting(bigint) to authenticated;

-- 4) 기관 담당자: [고쳐 주세요] + 메모 → '수정 요청' ----------------------------------------------
create or replace function public.org_request_posting_change(p_request_id bigint, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  note text := btrim(coalesce(p_note, ''));
begin
  if not exists (select 1 from public.instructor_requests r where r.id = p_request_id and r.requester_id = (select auth.uid())) then
    raise exception '내 의뢰가 아닙니다' using errcode = '42501';
  end if;
  if char_length(note) not between 1 and 500 then
    raise exception '고칠 내용을 500자 안으로 적어 주세요' using errcode = '22023';
  end if;
  update public.request_postings
  set status = '수정 요청', review_note = note, reviewed_at = now()
  where request_id = p_request_id and status = '기관 확인 중';
  if not found then
    raise exception '확인할 공고가 없어요. 화면을 새로고침해 주세요' using errcode = '22023';
  end if;
end;
$$;
revoke execute on function public.org_request_posting_change(bigint, text) from public, anon;
grant execute on function public.org_request_posting_change(bigint, text) to authenticated;

-- 5) 기관 담당자 '내 의뢰'의 공고 읽기에 작성자 더하기 (request-postings.sql 의 my_posting + written_by) ---
drop function if exists public.my_posting(bigint);
create function public.my_posting(p_request_id bigint)
returns table (
  title text, deadline date, description text, qualifications text, documents text,
  status text, review_note text, job_id bigint, submitted_at timestamptz, reviewed_at timestamptz, closed_at timestamptz,
  written_by text
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.title, p.deadline, p.description, p.qualifications, p.documents,
         p.status, p.review_note, p.job_id, p.submitted_at, p.reviewed_at, p.closed_at,
         p.written_by
  from public.request_postings p
  join public.instructor_requests r on r.id = p.request_id
  where p.request_id = p_request_id
    and r.requester_id = (select auth.uid());
$$;
revoke execute on function public.my_posting(bigint) from public, anon;
grant execute on function public.my_posting(bigint) to authenticated;

-- 6) 기관이 직접 쓰는 공고(save_my_posting)는 운영자가 쓴 공고를 덮어쓰지 않게 막기 --------------------
-- (예전 save_my_posting 은 '승인'만 막았다. 운영자가 쓴 공고가 '기관 확인 중'·'수정 요청'이면 기관은 버튼으로만 답한다.)
create or replace function public.save_my_posting(
  p_request_id     bigint,
  p_title          text,
  p_deadline       date,
  p_description    text,
  p_qualifications text default null,
  p_documents      text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_status text;
  current_writer text;
begin
  if (select auth.uid()) is null then
    raise exception '로그인이 필요합니다' using errcode = '42501';
  end if;
  if not exists (select 1 from public.instructor_requests r where r.id = p_request_id and r.requester_id = (select auth.uid())) then
    raise exception '내 의뢰가 아닙니다' using errcode = '42501';
  end if;
  if p_deadline is null or p_deadline < (now() at time zone 'Asia/Seoul')::date then
    raise exception '마감일은 오늘 이후여야 합니다' using errcode = '22023';
  end if;
  select status, written_by into current_status, current_writer from public.request_postings where request_id = p_request_id;
  if current_status = '승인' then
    raise exception '승인된 공고는 고칠 수 없습니다. 운영자에게 알려 주세요' using errcode = '22023';
  end if;
  if current_writer = '운영자' then
    raise exception '강사잇다가 쓴 공고예요. 내 의뢰 화면에서 [이대로 올려 주세요] 또는 [고쳐 주세요]를 눌러 주세요' using errcode = '22023';
  end if;

  insert into public.request_postings (request_id, title, deadline, description, qualifications, documents, status, review_note, submitted_at, reviewed_at)
  values (p_request_id, btrim(p_title), p_deadline, btrim(p_description),
          nullif(btrim(coalesce(p_qualifications, '')), ''), nullif(btrim(coalesce(p_documents, '')), ''),
          '검토 중', null, now(), null)
  on conflict (request_id) do update
    set title = excluded.title, deadline = excluded.deadline, description = excluded.description,
        qualifications = excluded.qualifications, documents = excluded.documents,
        status = '검토 중', review_note = null, submitted_at = now(), reviewed_at = null;
end;
$$;
revoke execute on function public.save_my_posting(bigint, text, date, text, text, text) from public, anon;
grant execute on function public.save_my_posting(bigint, text, date, text, text, text) to authenticated;

-- Supabase에게 바뀐 표·새 함수를 알리기
notify pgrst, 'reload schema';

-- 이 줄이 결과 칸에 보이면 끝난 것입니다.
select '의뢰 공고 (기관 확인 뒤 게시) 준비 완료' as 결과;
