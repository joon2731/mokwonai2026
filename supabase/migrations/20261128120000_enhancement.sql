-- =====================================================================
-- 방바통 MVP 보완 (Phase 1 보안·로직 + Phase 2 시연 지원)
-- 20261128000000_init.sql 다음에 실행한다. 여러 번 실행해도 안전하게 작성.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. 상세 주소 전용 조회 RPC
--    상세 주소는 이미 listings 와 분리된 listing_private 테이블에 있고 RLS 로 보호된다.
--    화면은 이 함수로만 상세 주소를 읽는다 (RLS 와 같은 조건을 한 번 더 검사 = 이중 방어).
--    볼 수 있는 사람: ① 작성자 ② 관리자 ③ 교대가 accepted 이상으로 진행된 입주 희망자
-- ---------------------------------------------------------------------
create or replace function public.get_listing_detail_address(p_listing uuid)
returns text language plpgsql stable security definer set search_path = public as $$
declare
  v_owner uuid;
  v_detail text;
begin
  if auth.uid() is null then return null; end if;
  select owner_id into v_owner from public.listings where id = p_listing;
  if v_owner is null then return null; end if;

  if not (
    v_owner = auth.uid()
    or public.is_admin()
    or exists (
      select 1 from public.handovers h
      where h.listing_id = p_listing and h.seeker_id = auth.uid()
        and h.status in ('accepted', 'landlord_contacted', 'landlord_approved',
                         'contract_signed', 'move_in_scheduled', 'completed')
    )
  ) then
    return null;
  end if;

  select address_detail into v_detail from public.listing_private where listing_id = p_listing;
  return nullif(v_detail, '');
end;
$$;

-- ---------------------------------------------------------------------
-- 2. 체크리스트: 교대 '요청' 시점이 아니라 '수락' 시점에 거래 유형별로 생성
-- ---------------------------------------------------------------------
-- 거래 유형별 기본 체크리스트 (stage = 이 상태에서 다음으로 넘어가려면 양쪽 모두 체크해야 하는 단계)
--   공통: 시설물 파손 여부 확인 / 관리비 및 공과금 정산 / 열쇠·비밀번호 인계
--   승계: 집주인 계약 승계 동의 확인 / 신규 임대차계약서 작성 / 전입신고 및 확정일자
--   전대: 집주인 전대 동의서 서면 확보 / 전대차 계약서 작성 / 전입신고 및 확정일자
create or replace function public.create_handover_checklist(p_handover uuid, p_deal public.deal_type)
returns void language sql security definer set search_path = public as $$
  insert into public.handover_checklist (handover_id, stage, item_key)
  select p_handover, i.stage::public.handover_status, i.item_key
    from (values
      ('accepted',           'facility_check',            null),
      ('landlord_contacted', 'landlord_transfer_consent', 'transfer'),
      ('landlord_contacted', 'sublease_consent_doc',      'sublease'),
      ('landlord_approved',  'new_lease_contract',        'transfer'),
      ('landlord_approved',  'sublease_contract',         'sublease'),
      ('contract_signed',    'bills_settlement',          null),
      ('move_in_scheduled',  'keys_handover',             null),
      ('move_in_scheduled',  'move_in_report',            null)
    ) as i(stage, item_key, deal)
   where i.deal is null or i.deal = p_deal::text
  on conflict (handover_id, item_key) do nothing;
$$;
revoke execute on function public.create_handover_checklist(uuid, public.deal_type) from public, anon, authenticated;

-- 교대 요청: 체크리스트는 만들지 않는다 (수락 시 생성)
create or replace function public.request_handover(p_listing uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  l public.listings;
  v_id uuid;
begin
  if auth.uid() is null then raise exception '로그인이 필요해요'; end if;
  select * into l from public.listings where id = p_listing;
  if l.id is null then raise exception '매물을 찾을 수 없어요'; end if;
  if l.status = 'matched' then raise exception '현재 다른 입주 희망자와 교대가 진행 중입니다'; end if;
  if l.status <> 'active' then raise exception '지금은 교대 요청을 할 수 없는 매물이에요'; end if;
  if l.owner_id = auth.uid() then raise exception '내 매물에는 요청할 수 없어요'; end if;
  if exists (select 1 from public.handovers where listing_id = p_listing and seeker_id = auth.uid()
             and status not in ('completed', 'cancelled')) then
    raise exception '이미 진행 중인 요청이 있어요';
  end if;

  insert into public.handovers (listing_id, owner_id, seeker_id)
  values (p_listing, l.owner_id, auth.uid())
  returning id into v_id;

  insert into public.handover_events (handover_id, actor_id, from_status, to_status)
  values (v_id, auth.uid(), null, 'requested');
  return v_id;
end;
$$;

-- 교대 단계 진행 / 취소
create or replace function public.advance_handover(
  p_id uuid,
  p_to public.handover_status,
  p_note text default null,
  p_move_in_date date default null
)
returns void language plpgsql security definer set search_path = public as $$
declare
  h public.handovers;
  l public.listings;
  v_me uuid := auth.uid();
  v_role text;
  v_allowed text;
begin
  select * into h from public.handovers where id = p_id for update;
  if h.id is null then raise exception '교대 진행 정보를 찾을 수 없어요'; end if;
  if v_me = h.owner_id then v_role := 'owner';
  elsif v_me = h.seeker_id then v_role := 'seeker';
  else raise exception '권한이 없어요';
  end if;
  if h.status in ('completed', 'cancelled') then raise exception '이미 끝난 진행이에요'; end if;

  -- 매물 행을 잠가서 두 요청이 동시에 수락되는 경쟁 상태를 막는다
  select * into l from public.listings where id = h.listing_id for update;

  if p_to = 'cancelled' then
    if coalesce(trim(p_note), '') = '' then raise exception '취소 사유를 입력해 주세요'; end if;
    update public.handovers set status = 'cancelled', cancelled_reason = trim(p_note), updated_at = now() where id = p_id;
    -- 수락 이후 취소면 매물 잠금 해제 → 다른 문의자 채팅방에서도 다시 요청 가능
    if h.status <> 'requested' then
      update public.listings set status = 'active', updated_at = now() where id = h.listing_id and status = 'matched';
    end if;
  else
    v_allowed := case
      when h.status = 'requested'          and p_to = 'accepted'           then 'owner'
      when h.status = 'accepted'           and p_to = 'landlord_contacted' then 'owner'
      when h.status = 'landlord_contacted' and p_to = 'landlord_approved'  then 'owner'
      when h.status = 'landlord_approved'  and p_to = 'contract_signed'    then 'both'
      when h.status = 'contract_signed'    and p_to = 'move_in_scheduled'  then 'both'
      when h.status = 'move_in_scheduled'  and p_to = 'completed'          then 'seeker'
      else null
    end;
    if v_allowed is null then
      raise exception '허용되지 않는 단계 이동이에요 (% → %)', h.status, p_to;
    end if;
    if v_allowed <> 'both' and v_allowed <> v_role then
      raise exception '이 단계는 상대방이 진행해야 해요';
    end if;
    -- 현재 단계의 필수 체크리스트는 양쪽 모두 확인해야 다음으로 넘어간다
    if exists (select 1 from public.handover_checklist
               where handover_id = p_id and stage = h.status
                 and not (owner_checked and seeker_checked)) then
      raise exception '이번 단계 체크리스트를 양쪽 모두 확인해야 다음으로 넘어갈 수 있어요';
    end if;

    if p_to = 'accepted' then
      if l.status <> 'active' then
        raise exception '이미 다른 사람과 진행 중이거나 공개되지 않은 매물이에요';
      end if;
      update public.listings set status = 'matched', updated_at = now() where id = h.listing_id;
      -- 거래 유형에 맞는 체크리스트 생성
      perform public.create_handover_checklist(p_id, l.deal_type);
      -- 같은 매물의 다른 대기 요청은 자동 취소
      with c as (
        update public.handovers
           set status = 'cancelled', cancelled_reason = '양도인이 다른 요청을 수락했어요', updated_at = now()
         where listing_id = h.listing_id and id <> p_id and status = 'requested'
        returning id
      )
      insert into public.handover_events (handover_id, actor_id, from_status, to_status, note)
      select c.id, v_me, 'requested', 'cancelled', '양도인이 다른 요청을 수락했어요' from c;
    elsif p_to = 'move_in_scheduled' then
      if p_move_in_date is null then raise exception '입주 날짜를 입력해 주세요'; end if;
      update public.handovers set move_in_date = p_move_in_date where id = p_id;
    elsif p_to = 'completed' then
      update public.listings set status = 'closed', updated_at = now() where id = h.listing_id;
    end if;

    update public.handovers set status = p_to, updated_at = now() where id = p_id;
  end if;

  insert into public.handover_events (handover_id, actor_id, from_status, to_status, note)
  values (p_id, v_me, h.status, p_to, nullif(trim(coalesce(p_note, '')), ''));
end;
$$;

-- 기존 데이터 정리: 아직 '요청' 상태인 교대에 미리 만들어진 옛 체크리스트는 지운다 (수락 시 새로 생성)
delete from public.handover_checklist c
 using public.handovers h
 where c.handover_id = h.id and h.status = 'requested';

-- ---------------------------------------------------------------------
-- 3. 관리자 즉시 승인 (데모 툴바 · 관리자 페이지용)
--    관리자만 실행 가능. 대기 중 인증이 있으면 승인 처리하고, 매물을 공개 + 인증 배지.
-- ---------------------------------------------------------------------
create or replace function public.admin_force_approve_listing(p_listing uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_owner uuid;
begin
  if not public.is_admin() then raise exception '관리자만 할 수 있어요'; end if;
  select owner_id into v_owner from public.listings where id = p_listing;
  if v_owner is null then raise exception '매물을 찾을 수 없어요'; end if;

  update public.verifications
     set status = 'approved', reviewed_by = auth.uid(), reviewed_at = now()
   where listing_id = p_listing and status = 'pending';
  update public.profiles set verified_at = coalesce(verified_at, now()) where id = v_owner;
  update public.listings
     set verified = true,
         status = case when status in ('draft', 'pending_verification', 'hidden') then 'active'::public.listing_status else status end,
         updated_at = now()
   where id = p_listing;
end;
$$;

revoke execute on function
  public.get_listing_detail_address(uuid),
  public.admin_force_approve_listing(uuid)
from public, anon;
grant execute on function
  public.get_listing_detail_address(uuid),
  public.admin_force_approve_listing(uuid)
to authenticated;

-- ---------------------------------------------------------------------
-- 4. 매물 상태 실시간 반영 (채팅방에서 matched/active 전환 즉시 감지)
-- ---------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
     where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'listings'
  ) then
    alter publication supabase_realtime add table public.listings;
  end if;
end $$;
