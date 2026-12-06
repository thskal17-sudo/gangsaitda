-- 강사잇다 · 이메일 인증을 마친 회원만 회원 정보(members)에 올리기
-- sms-consent.sql 을 먼저 실행한 뒤, Supabase SQL Editor 에 통째로 붙여넣고 Run 을 한 번 누릅니다.
-- 여러 번 실행해도 괜찮습니다. 이미 가입한 회원(모두 인증된 상태)은 그대로입니다.
--
-- 왜: 이메일 인증(Confirm email)을 켜면, 거짓 이메일로 가입 신청만 하고 인증번호를 못 넣은 계정이 생깁니다.
--     지금까지는 [가입하기]를 누르는 순간 회원 정보가 생겨 관리자 회원 목록에 그런 계정도 보였습니다.
--     이제는 인증을 마친 순간(email_confirmed_at 이 채워질 때) 회원 정보가 생깁니다.
--     이메일 인증이 꺼져 있으면 가입과 동시에 인증된 것으로 처리되므로 예전과 똑같이 바로 생깁니다.
--
-- - 가입할 때의 검사(개인정보 동의·이름·연락처·회원 종류·기관명)는 예전처럼 [가입하기]를 누를 때 합니다.
-- - 동의 시각은 가입을 누른 시각(계정이 만들어진 시각)으로 남깁니다 (인증한 시각이 아니라).

-- 1) 회원 정보 만들기 (가입할 때 검사 + 인증된 계정만 만들기) ---------------------------------
create or replace function public.handle_new_member()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  member_name  text := trim(coalesce(new.raw_user_meta_data ->> 'name', ''));
  member_phone text := regexp_replace(coalesce(new.raw_user_meta_data ->> 'phone', ''), '\D', '', 'g');
  member_kind  text := coalesce(nullif(new.raw_user_meta_data ->> 'member_type', ''), '강사');
  member_org   text := nullif(trim(coalesce(new.raw_user_meta_data ->> 'org_name', '')), '');
  member_sms   boolean := coalesce(new.raw_user_meta_data ->> 'sms_agreed', '') = 'true';
  joined_at    timestamptz := coalesce(new.created_at, now());
  valid        boolean;
begin
  valid := coalesce(new.raw_user_meta_data ->> 'privacy_agreed', '') = 'true'
           and member_name <> '' and member_phone <> ''
           and member_kind in ('강사', '기관')
           and (member_kind <> '기관' or member_org is not null);

  if tg_op = 'INSERT' then
    -- 가입할 때: 예전처럼 검사해서 빠진 게 있으면 가입을 거절한다.
    if coalesce(new.raw_user_meta_data ->> 'privacy_agreed', '') <> 'true' then
      raise exception '개인정보 수집·이용 동의가 필요합니다';
    end if;
    if member_name = '' or member_phone = '' then
      raise exception '이름과 연락처가 필요합니다';
    end if;
    if member_kind not in ('강사', '기관') then
      raise exception '회원 종류는 강사 또는 기관이어야 합니다';
    end if;
    if member_kind = '기관' and member_org is null then
      raise exception '기관명이 필요합니다';
    end if;
  elsif not valid then
    -- 인증할 때(UPDATE): 가입 정보가 없는 계정(운영자가 직접 만든 계정 등)은 막지 않고 회원 정보만 만들지 않는다.
    return new;
  end if;

  -- 이메일 인증을 마친 계정만 회원 정보를 만든다. (인증 전이면 인증하는 순간 아래 2)의 트리거가 다시 부른다)
  if new.email_confirmed_at is null then
    return new;
  end if;

  insert into public.members (id, name, phone, email, privacy_agreed_at, member_type, org_name, sms_agreed_at, sms_updated_at)
  values (new.id, member_name, member_phone, new.email, joined_at, member_kind,
          case when member_kind = '기관' then left(member_org, 50) end,
          case when member_sms then joined_at end,
          joined_at)
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke execute on function public.handle_new_member() from public, anon, authenticated;

-- 2) 이메일 인증을 마친 순간 회원 정보 만들기 -------------------------------------------------
-- (가입할 때의 트리거 on_auth_user_created 는 members.sql 에서 이미 만들어 두었다)
drop trigger if exists on_auth_user_confirmed on auth.users;
create trigger on_auth_user_confirmed
  after update of email_confirmed_at on auth.users
  for each row
  when (old.email_confirmed_at is null and new.email_confirmed_at is not null)
  execute function public.handle_new_member();

-- Supabase에게 바뀐 함수를 알리기
notify pgrst, 'reload schema';

-- 이 줄이 결과 칸에 보이면 끝난 것입니다.
-- 인증_안_한_계정: 가입 신청만 하고 인증번호를 넣지 않은 계정 수 (회원 목록에는 보이지 않음)
select '이메일 인증 준비 완료' as 결과,
       (select count(*) from public.members) as 회원_수,
       (select count(*) from auth.users where email_confirmed_at is null) as 인증_안_한_계정;
