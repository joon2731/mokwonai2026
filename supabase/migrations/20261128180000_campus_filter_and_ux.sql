-- =====================================================================
-- 방바통 학교 주변 필터 · 거래 편의/안전 기능
-- 20261128150000_trust_policy.sql 다음에 실행. 여러 번 실행해도 안전하게 작성.
--
-- ※ 학교 주변 필터·도보 거리 계산은 매물 좌표(lat/lng)로 앱에서 계산하므로 DB 변경이 없다.
-- ※ 매물 등록 일정 검증(입주 가능일 < 계약 만료일)은 zod + 아래 CHECK 제약으로 이중 검사.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. 일정 정합성: 입주 가능일은 계약 만료일보다 이전이어야 한다
--    (NOT VALID: 기존 행은 검사하지 않고, 앞으로 들어오는 등록·수정만 검사)
-- ---------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'listings_available_before_lease_end') then
    alter table public.listings
      add constraint listings_available_before_lease_end
      check (available_from < lease_end_date) not valid;
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 2. 집주인 동의 증빙 (교대 진행 '집주인 동의' 단계)
--    동의 문자/카톡 캡처, 전대 동의서 사진을 올리고 양도인·입주 희망자가 함께 본다.
-- ---------------------------------------------------------------------
alter table public.handovers add column if not exists landlord_proof_path text;
alter table public.handovers add column if not exists landlord_proof_uploaded_at timestamptz;
alter table public.handovers add column if not exists landlord_proof_uploaded_by uuid references public.profiles (id) on delete set null;

-- 저장소 폴더 이름(= 교대 id)으로 당사자인지 확인. 폴더 이름이 uuid 가 아니면 false.
create or replace function public.is_handover_party_folder(p_folder text)
returns boolean language plpgsql stable security definer set search_path = public as $$
begin
  if p_folder !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return false;
  end if;
  return exists (
    select 1 from public.handovers h
     where h.id = p_folder::uuid and auth.uid() in (h.owner_id, h.seeker_id)
  ) or public.is_admin();
end;
$$;

-- 비공개 버킷: handover-proofs/{handover_id}/{파일}
insert into storage.buckets (id, name, public)
values ('handover-proofs', 'handover-proofs', false)
on conflict (id) do nothing;

drop policy if exists "handover-proofs: 당사자 업로드" on storage.objects;
create policy "handover-proofs: 당사자 업로드" on storage.objects for insert to authenticated
  with check (bucket_id = 'handover-proofs'
              and public.is_handover_party_folder((storage.foldername(name))[1]));

drop policy if exists "handover-proofs: 당사자 읽기" on storage.objects;
create policy "handover-proofs: 당사자 읽기" on storage.objects for select to authenticated
  using (bucket_id = 'handover-proofs'
         and public.is_handover_party_folder((storage.foldername(name))[1]));

-- 증빙 경로 저장: 당사자만, 집주인 연락~계약 체결 단계에서만, 그 교대의 폴더 경로만
create or replace function public.set_landlord_proof(p_id uuid, p_path text)
returns void language plpgsql security definer set search_path = public as $$
declare
  h public.handovers;
begin
  select * into h from public.handovers where id = p_id for update;
  if h.id is null then raise exception '교대 진행 정보를 찾을 수 없어요'; end if;
  if auth.uid() is null or auth.uid() not in (h.owner_id, h.seeker_id) then
    raise exception '권한이 없어요';
  end if;
  if h.status not in ('landlord_contacted', 'landlord_approved', 'contract_signed') then
    raise exception '집주인 동의 증빙은 집주인 연락 ~ 계약 체결 단계에서만 올릴 수 있어요';
  end if;
  if p_path is null or p_path not like p_id::text || '/%' then
    raise exception '잘못된 파일 경로예요';
  end if;

  update public.handovers
     set landlord_proof_path = p_path,
         landlord_proof_uploaded_at = now(),
         landlord_proof_uploaded_by = auth.uid(),
         updated_at = now()
   where id = p_id;

  insert into public.handover_events (handover_id, actor_id, from_status, to_status, note)
  values (p_id, auth.uid(), h.status, h.status, '집주인 동의 증빙을 올렸어요');
end;
$$;

revoke execute on function public.set_landlord_proof(uuid, text) from public, anon;
grant execute on function public.set_landlord_proof(uuid, text) to authenticated;
grant execute on function public.is_handover_party_folder(text) to authenticated;
revoke execute on function public.is_handover_party_folder(text) from public, anon;
