-- =====================================================================
-- 방바통 실거주자 신뢰성 강화 정책
-- 20261128120000_enhancement.sql 다음에 실행. 여러 번 실행해도 안전하게 작성.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. 계정당 활성 매물 최대 2개 (중개업자 유입 차단)
--    활성 = 인증 심사 중 / 공개 중 / 교대 진행 중
--    (현재 사는 방 + 이사 예정인 방까지만 현실적으로 허용)
-- ---------------------------------------------------------------------
create or replace function public.check_max_active_listings()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_count integer;
begin
  -- 등록(INSERT): 새 초안·공개 매물은 검사. 이미 끝난 거래 기록(closed)·숨김(hidden)은 제외
  if tg_op = 'INSERT' and new.status in ('closed', 'hidden') then return new; end if;
  -- 수정인데 활성 상태로 '새로 들어오는' 경우가 아니면 검사하지 않는다
  -- (예: matched → active 로 돌아오는 교대 취소는 이미 활성이므로 통과)
  if tg_op = 'UPDATE' then
    if new.status not in ('pending_verification', 'active', 'matched') then return new; end if;
    if old.status in ('pending_verification', 'active', 'matched') and old.owner_id = new.owner_id then
      return new;
    end if;
  end if;

  select count(*) into v_count
    from public.listings
   where owner_id = new.owner_id
     and id <> new.id
     and status in ('pending_verification', 'active', 'matched');

  if v_count >= 2 then
    raise exception '실거주자 보호 정책에 따라 계정당 최대 2개의 활성 매물만 등록할 수 있습니다.'
      using errcode = 'P0001', hint = 'max_active_listings';
  end if;
  return new;
end;
$$;

drop trigger if exists check_max_active_listings on public.listings;
create trigger check_max_active_listings
  before insert or update of status, owner_id on public.listings
  for each row execute function public.check_max_active_listings();

-- ---------------------------------------------------------------------
-- 2. 실거주 인증 배지를 '매물 단위'로 귀속
--    listings.verified 는 그 매물(listing_id)에 대해 승인된 인증 기록이 있을 때만 true.
--    프로필 인증(profiles.verified_at)은 배지 판단에 쓰지 않는다.
-- ---------------------------------------------------------------------
create or replace function public.refresh_listing_verified(p_listing uuid)
returns void language sql security definer set search_path = public as $$
  update public.listings l
     set verified = exists (
           select 1 from public.verifications v
            where v.listing_id = l.id and v.status = 'approved')
   where l.id = p_listing;
$$;

create or replace function public.sync_listing_verified()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    perform public.refresh_listing_verified(old.listing_id);
    return null;
  end if;
  perform public.refresh_listing_verified(new.listing_id);
  if tg_op = 'UPDATE' and old.listing_id <> new.listing_id then
    perform public.refresh_listing_verified(old.listing_id);
  end if;
  return null;
end;
$$;

drop trigger if exists sync_listing_verified on public.verifications;
create trigger sync_listing_verified
  after insert or update or delete on public.verifications
  for each row execute function public.sync_listing_verified();

-- 기존 데이터 정리: 승인 기록 없이 verified=true 인 매물은 관리자 직접 승인 기록을 만들어 상태를 보존
insert into public.verifications (user_id, listing_id, doc_paths, status, reviewed_at)
select l.owner_id, l.id, '{}', 'approved', now()
  from public.listings l
 where l.verified
   and not exists (select 1 from public.verifications v where v.listing_id = l.id and v.status = 'approved');

update public.listings l
   set verified = exists (select 1 from public.verifications v where v.listing_id = l.id and v.status = 'approved');

-- 관리자 즉시 승인: 대기 중 신청이 있으면 승인, 없으면 '관리자 직접 승인' 기록을 남긴다
-- (배지는 위 트리거가 인증 기록을 보고 자동으로 붙인다)
create or replace function public.admin_force_approve_listing(p_listing uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_owner uuid;
begin
  if not public.is_admin() then raise exception '관리자만 할 수 있어요'; end if;
  select owner_id into v_owner from public.listings where id = p_listing;
  if v_owner is null then raise exception '매물을 찾을 수 없어요'; end if;

  -- 공개 전환을 먼저 해서, 활성 매물 2개 제한에 걸리면 아무것도 바뀌지 않게 한다
  update public.listings
     set status = case when status in ('draft', 'pending_verification', 'hidden') then 'active'::public.listing_status else status end,
         updated_at = now()
   where id = p_listing;

  update public.verifications
     set status = 'approved', reviewed_by = auth.uid(), reviewed_at = now()
   where listing_id = p_listing and status = 'pending';
  if not found then
    insert into public.verifications (user_id, listing_id, doc_paths, status, reviewed_by, reviewed_at)
    values (v_owner, p_listing, '{}', 'approved', auth.uid(), now());
  end if;

  update public.profiles set verified_at = coalesce(verified_at, now()) where id = v_owner;
end;
$$;

revoke execute on function
  public.refresh_listing_verified(uuid),
  public.sync_listing_verified(),
  public.check_max_active_listings()
from public, anon, authenticated;
