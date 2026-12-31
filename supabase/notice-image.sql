-- 강사잇다 · 공지사항 사진 (공지 하나에 사진 1장, 운영자가 관리자 화면 '공지사항'에서 올림)
-- notices.sql 을 먼저 실행한 뒤, Supabase SQL Editor 에 통째로 붙여넣고 Run 을 한 번 누릅니다.
-- 여러 번 실행해도 괜찮습니다. 이미 쓴 공지와 올린 사진은 그대로 남습니다.

-- 1) 공지 표에 사진 칸 더하기 --------------------------------------------------
-- 사진은 아래 저장소(notice-images) 안의 파일 이름. 사진이 없으면 비어 있음.
alter table public.notices add column if not exists image text;

alter table public.notices drop constraint if exists notices_image_check;
alter table public.notices add constraint notices_image_check
  check (image is null or char_length(image) between 1 and 200);

-- 2) 사진 저장소 (공개, 한 장 5MB 까지, jpg·png·webp 만) ----------------------
-- 공지사항은 누구나 보므로 사진도 누구나 볼 수 있다. 올리기·지우기는 관리자만.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('notice-images', 'notice-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "관리자는 공지 사진을 올린다" on storage.objects;
create policy "관리자는 공지 사진을 올린다" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'notice-images' and (select public.is_admin()));

-- 지울 때 저장소가 파일을 먼저 찾아보므로 관리자에게 목록 보기도 허락한다 (사진 자체는 공개 주소로 누구나 봄)
drop policy if exists "관리자는 공지 사진 목록을 본다" on storage.objects;
create policy "관리자는 공지 사진 목록을 본다" on storage.objects
  for select to authenticated
  using (bucket_id = 'notice-images' and (select public.is_admin()));

drop policy if exists "관리자는 공지 사진을 지운다" on storage.objects;
create policy "관리자는 공지 사진을 지운다" on storage.objects
  for delete to authenticated
  using (bucket_id = 'notice-images' and (select public.is_admin()));

-- Supabase에게 바뀐 표를 알리기 (이게 없으면 'schema cache' 오류가 날 수 있음)
notify pgrst, 'reload schema';

select count(*) as 지금_공지_수, count(image) as 사진_있는_공지_수 from public.notices;
