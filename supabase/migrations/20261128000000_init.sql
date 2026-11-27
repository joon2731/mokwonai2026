-- =====================================================================
-- 방바통 MVP 초기 스키마
-- Supabase 대시보드 → SQL Editor 에 이 파일 전체를 붙여넣고 Run 하면 된다.
-- (또는 Supabase CLI: supabase db push)
-- =====================================================================

-- ---------- ENUM ----------
create type public.deal_type as enum ('transfer', 'sublease');
create type public.listing_status as enum ('draft', 'pending_verification', 'active', 'matched', 'closed', 'hidden');
create type public.landlord_consent as enum ('agreed', 'not_yet');
create type public.verification_status as enum ('pending', 'approved', 'rejected');
create type public.handover_status as enum (
  'requested', 'accepted', 'landlord_contacted', 'landlord_approved',
  'contract_signed', 'move_in_scheduled', 'completed', 'cancelled'
);
create type public.user_role as enum ('user', 'admin');

-- ---------- TABLES ----------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  nickname    text not null default '사용자' check (char_length(nickname) between 1 and 20),
  avatar_url  text,
  verified_at timestamptz,
  role        public.user_role not null default 'user',
  created_at  timestamptz not null default now()
);

create table public.listings (
  id               uuid primary key default gen_random_uuid(),
  owner_id         uuid not null references public.profiles (id) on delete cascade,
  deal_type        public.deal_type not null,
  status           public.listing_status not null default 'draft',
  verified         boolean not null default false,
  title            text not null check (char_length(title) between 2 and 80),
  description      text not null default '',
  address_public   text not null,               -- 동 단위까지만 (공개)
  lat              double precision not null,
  lng              double precision not null,
  room_type        text not null,
  deposit          integer not null check (deposit >= 0),          -- 만원
  monthly_rent     integer not null check (monthly_rent >= 0),     -- 만원
  maintenance_fee  integer not null default 0 check (maintenance_fee >= 0),
  lease_end_date   date not null,
  available_from   date not null,
  area_m2          numeric(6, 2),
  floor            integer,
  options          jsonb not null default '[]'::jsonb,
  landlord_consent public.landlord_consent not null default 'not_yet',
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index listings_status_created_idx on public.listings (status, created_at desc);
create index listings_owner_idx on public.listings (owner_id);

-- 상세주소는 별도 테이블: 소유자·관리자·수락된 교대 상대방만 볼 수 있다.
create table public.listing_private (
  listing_id     uuid primary key references public.listings (id) on delete cascade,
  address_detail text not null default ''
);

create table public.listing_photos (
  id           uuid primary key default gen_random_uuid(),
  listing_id   uuid not null references public.listings (id) on delete cascade,
  storage_path text not null,
  sort_order   integer not null default 0
);
create index listing_photos_listing_idx on public.listing_photos (listing_id);

create table public.verifications (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles (id) on delete cascade,
  listing_id    uuid not null references public.listings (id) on delete cascade,
  doc_paths     text[] not null,
  status        public.verification_status not null default 'pending',
  reject_reason text,
  reviewed_by   uuid references public.profiles (id),
  reviewed_at   timestamptz,
  created_at    timestamptz not null default now()
);

create table public.favorites (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  listing_id uuid not null references public.listings (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, listing_id)
);

create table public.conversations (
  id              uuid primary key default gen_random_uuid(),
  listing_id      uuid not null references public.listings (id) on delete cascade,
  owner_id        uuid not null references public.profiles (id) on delete cascade,
  seeker_id       uuid not null references public.profiles (id) on delete cascade,
  last_message_at timestamptz not null default now(),
  created_at      timestamptz not null default now(),
  unique (listing_id, seeker_id)
);

create table public.messages (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id       uuid not null references public.profiles (id) on delete cascade,
  body            text not null check (char_length(body) between 1 and 2000),
  read_at         timestamptz,
  created_at      timestamptz not null default now()
);
create index messages_conversation_idx on public.messages (conversation_id, created_at);

create table public.handovers (
  id               uuid primary key default gen_random_uuid(),
  listing_id       uuid not null references public.listings (id) on delete cascade,
  owner_id         uuid not null references public.profiles (id) on delete cascade,
  seeker_id        uuid not null references public.profiles (id) on delete cascade,
  status           public.handover_status not null default 'requested',
  move_in_date     date,
  cancelled_reason text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
-- 한 사람이 같은 매물에 진행 중인 교대는 하나만
create unique index handovers_one_open_per_seeker
  on public.handovers (listing_id, seeker_id)
  where status not in ('completed', 'cancelled');

create table public.handover_events (
  id          uuid primary key default gen_random_uuid(),
  handover_id uuid not null references public.handovers (id) on delete cascade,
  actor_id    uuid references public.profiles (id) on delete set null,
  from_status public.handover_status,
  to_status   public.handover_status not null,
  note        text,
  created_at  timestamptz not null default now()
);

create table public.handover_checklist (
  id             uuid primary key default gen_random_uuid(),
  handover_id    uuid not null references public.handovers (id) on delete cascade,
  stage          public.handover_status not null,  -- 이 상태에서 다음으로 넘어가려면 양쪽 체크 필요
  item_key       text not null,
  owner_checked  boolean not null default false,
  seeker_checked boolean not null default false,
  unique (handover_id, item_key)
);

-- ---------- HELPERS / TRIGGERS ----------
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- 회원가입 시 프로필 자동 생성
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, nickname)
  values (
    new.id,
    left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'nickname'), ''), split_part(new.email, '@', 1), '사용자'), 20)
  );
  return new;
end;
$$;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 메시지가 오면 대화방 정렬용 시각 갱신
create or replace function public.touch_conversation()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.conversations set last_message_at = new.created_at where id = new.conversation_id;
  return new;
end;
$$;
create trigger on_message_inserted
  after insert on public.messages
  for each row execute function public.touch_conversation();

-- ---------- RLS ----------
alter table public.profiles           enable row level security;
alter table public.listings           enable row level security;
alter table public.listing_private    enable row level security;
alter table public.listing_photos     enable row level security;
alter table public.verifications      enable row level security;
alter table public.favorites          enable row level security;
alter table public.conversations      enable row level security;
alter table public.messages           enable row level security;
alter table public.handovers          enable row level security;
alter table public.handover_events    enable row level security;
alter table public.handover_checklist enable row level security;

-- 테이블 접근 권한 (실제로 무엇을 볼 수 있는지는 아래 RLS 정책이 결정).
-- 프로젝트 생성 시 "Grant API access to new tables automatically" 를 꺼 두었어도 동작하도록 명시한다.
grant usage on schema public to anon, authenticated;
grant select on all tables in schema public to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;

-- profiles: 닉네임은 공개, 본인은 닉네임·아바타만 수정 (role, verified_at 은 수정 불가)
create policy "profiles: 누구나 읽기" on public.profiles for select using (true);
create policy "profiles: 본인 수정" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
revoke update on public.profiles from anon, authenticated;
grant update (nickname, avatar_url) on public.profiles to authenticated;

-- listings: 공개 중/교대 중 매물은 누구나, 그 외는 본인·관리자·대화/교대 상대방만
create policy "listings: 읽기" on public.listings for select using (
  status in ('active', 'matched')
  or owner_id = auth.uid()
  or public.is_admin()
  or exists (select 1 from public.handovers h where h.listing_id = listings.id and h.seeker_id = auth.uid())
  or exists (select 1 from public.conversations c where c.listing_id = listings.id and c.seeker_id = auth.uid())
);
create policy "listings: 본인 등록 (초안으로만)" on public.listings for insert to authenticated
  with check (owner_id = auth.uid() and status = 'draft' and verified = false);
create policy "listings: 본인 수정" on public.listings for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "listings: 본인 삭제 (공개 전만)" on public.listings for delete to authenticated
  using (owner_id = auth.uid() and status in ('draft', 'pending_verification'));
-- status / verified 는 RPC(관리자 승인, 교대 진행)로만 바뀐다
revoke update on public.listings from anon, authenticated;
grant update (
  deal_type, title, description, address_public, lat, lng, room_type, deposit, monthly_rent,
  maintenance_fee, lease_end_date, available_from, area_m2, floor, options, landlord_consent, updated_at
) on public.listings to authenticated;

-- listing_private
create policy "private: 읽기" on public.listing_private for select using (
  public.is_admin()
  or exists (select 1 from public.listings l where l.id = listing_private.listing_id and l.owner_id = auth.uid())
  or exists (
    select 1 from public.handovers h
    where h.listing_id = listing_private.listing_id and h.seeker_id = auth.uid()
      and h.status not in ('requested', 'cancelled')
  )
);
create policy "private: 소유자 등록" on public.listing_private for insert to authenticated
  with check (exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = auth.uid()));
create policy "private: 소유자 수정" on public.listing_private for update to authenticated
  using (exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = auth.uid()));

-- listing_photos: 매물을 볼 수 있으면 사진도 볼 수 있다
create policy "photos: 읽기" on public.listing_photos for select
  using (exists (select 1 from public.listings l where l.id = listing_photos.listing_id));
create policy "photos: 소유자 등록" on public.listing_photos for insert to authenticated
  with check (exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = auth.uid()));
create policy "photos: 소유자 삭제" on public.listing_photos for delete to authenticated
  using (exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = auth.uid()));

-- verifications: 등록은 submit_verification RPC 로만
create policy "verifications: 본인/관리자 읽기" on public.verifications for select
  using (user_id = auth.uid() or public.is_admin());

-- favorites
create policy "favorites: 본인만" on public.favorites for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- conversations: 생성은 start_conversation RPC 로만
create policy "conversations: 참여자 읽기" on public.conversations for select
  using (auth.uid() in (owner_id, seeker_id) or public.is_admin());

-- messages
create policy "messages: 참여자 읽기" on public.messages for select using (
  exists (select 1 from public.conversations c
          where c.id = messages.conversation_id and auth.uid() in (c.owner_id, c.seeker_id))
);
create policy "messages: 참여자 보내기" on public.messages for insert to authenticated with check (
  sender_id = auth.uid()
  and exists (select 1 from public.conversations c
              where c.id = conversation_id and auth.uid() in (c.owner_id, c.seeker_id))
);
create policy "messages: 받은 메시지 읽음 처리" on public.messages for update to authenticated using (
  sender_id <> auth.uid()
  and exists (select 1 from public.conversations c
              where c.id = messages.conversation_id and auth.uid() in (c.owner_id, c.seeker_id))
);
revoke update on public.messages from anon, authenticated;
grant update (read_at) on public.messages to authenticated;

-- handovers: 변경은 RPC 로만
create policy "handovers: 당사자/관리자 읽기" on public.handovers for select
  using (auth.uid() in (owner_id, seeker_id) or public.is_admin());
create policy "handover_events: 당사자 읽기" on public.handover_events for select
  using (exists (select 1 from public.handovers h where h.id = handover_events.handover_id));
create policy "handover_checklist: 당사자 읽기" on public.handover_checklist for select
  using (exists (select 1 from public.handovers h where h.id = handover_checklist.handover_id));

-- ---------- RPC (상태 변경은 모두 여기서 검사) ----------

-- 매물 문의: 대화방을 만들거나 기존 대화방 id 반환
create or replace function public.start_conversation(p_listing uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_owner uuid;
  v_id uuid;
begin
  if auth.uid() is null then raise exception '로그인이 필요해요'; end if;
  select owner_id into v_owner from public.listings where id = p_listing and status in ('active', 'matched');
  if v_owner is null then raise exception '문의할 수 없는 매물이에요'; end if;
  if v_owner = auth.uid() then raise exception '내 매물에는 문의할 수 없어요'; end if;

  select id into v_id from public.conversations where listing_id = p_listing and seeker_id = auth.uid();
  if v_id is null then
    insert into public.conversations (listing_id, owner_id, seeker_id)
    values (p_listing, v_owner, auth.uid())
    returning id into v_id;
  end if;
  return v_id;
end;
$$;

-- 실거주 인증 서류 제출 → 매물 '인증 심사 중'
create or replace function public.submit_verification(p_listing uuid, p_paths text[])
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
  v_path text;
begin
  if auth.uid() is null then raise exception '로그인이 필요해요'; end if;
  if not exists (select 1 from public.listings
                 where id = p_listing and owner_id = auth.uid() and status in ('draft', 'pending_verification')) then
    raise exception '인증을 신청할 수 없는 매물이에요';
  end if;
  if coalesce(array_length(p_paths, 1), 0) = 0 then raise exception '서류를 1개 이상 올려 주세요'; end if;
  foreach v_path in array p_paths loop
    if v_path not like auth.uid()::text || '/%' then raise exception '잘못된 파일 경로예요'; end if;
  end loop;

  -- 이전 대기 중 신청은 새 신청으로 대체
  update public.verifications set status = 'rejected', reject_reason = '새 서류로 다시 신청함', reviewed_at = now()
   where listing_id = p_listing and status = 'pending';

  insert into public.verifications (user_id, listing_id, doc_paths)
  values (auth.uid(), p_listing, p_paths)
  returning id into v_id;

  update public.listings set status = 'pending_verification', updated_at = now() where id = p_listing;
  return v_id;
end;
$$;

-- 관리자: 인증 승인/반려
create or replace function public.review_verification(p_id uuid, p_approve boolean, p_reason text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  v public.verifications;
begin
  if not public.is_admin() then raise exception '관리자만 할 수 있어요'; end if;
  select * into v from public.verifications where id = p_id for update;
  if v.id is null or v.status <> 'pending' then raise exception '심사할 수 없는 신청이에요'; end if;

  if p_approve then
    update public.verifications set status = 'approved', reviewed_by = auth.uid(), reviewed_at = now() where id = p_id;
    update public.profiles set verified_at = coalesce(verified_at, now()) where id = v.user_id;
    update public.listings set status = 'active', verified = true, updated_at = now()
     where id = v.listing_id and status = 'pending_verification';
  else
    if coalesce(trim(p_reason), '') = '' then raise exception '반려 사유를 입력해 주세요'; end if;
    update public.verifications set status = 'rejected', reject_reason = p_reason, reviewed_by = auth.uid(), reviewed_at = now()
     where id = p_id;
    update public.listings set status = 'draft', updated_at = now()
     where id = v.listing_id and status = 'pending_verification';
  end if;
end;
$$;

-- 관리자: 매물 숨김/복구
create or replace function public.admin_set_listing_hidden(p_listing uuid, p_hidden boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception '관리자만 할 수 있어요'; end if;
  update public.listings
     set status = case when p_hidden then 'hidden'::public.listing_status
                       else (case when verified then 'active' else 'draft' end)::public.listing_status end,
         updated_at = now()
   where id = p_listing;
end;
$$;

-- 교대 요청 (입주 희망자)
create or replace function public.request_handover(p_listing uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  l public.listings;
  v_id uuid;
begin
  if auth.uid() is null then raise exception '로그인이 필요해요'; end if;
  select * into l from public.listings where id = p_listing;
  if l.id is null or l.status <> 'active' then raise exception '지금은 교대 요청을 할 수 없는 매물이에요'; end if;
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

  -- 단계별 체크리스트 (항목 문구는 lib/handover.ts CHECKLIST_LABEL)
  insert into public.handover_checklist (handover_id, stage, item_key) values
    (v_id, 'accepted',           'room_checked'),
    (v_id, 'landlord_contacted', 'landlord_consent'),
    (v_id, 'landlord_approved',  'contract_signed'),
    (v_id, 'contract_signed',    'deposit_plan'),
    (v_id, 'contract_signed',    'bills_plan'),
    (v_id, 'move_in_scheduled',  'keys_handed'),
    (v_id, 'move_in_scheduled',  'utilities_transferred'),
    (v_id, 'move_in_scheduled',  'move_in_report');
  return v_id;
end;
$$;

-- 교대 단계 진행 / 취소 — 상태 머신을 DB 한 곳에서 보장
create or replace function public.advance_handover(
  p_id uuid,
  p_to public.handover_status,
  p_note text default null,
  p_move_in_date date default null
)
returns void language plpgsql security definer set search_path = public as $$
declare
  h public.handovers;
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

  if p_to = 'cancelled' then
    if coalesce(trim(p_note), '') = '' then raise exception '취소 사유를 입력해 주세요'; end if;
    update public.handovers set status = 'cancelled', cancelled_reason = trim(p_note), updated_at = now() where id = p_id;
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
    if exists (select 1 from public.handover_checklist
               where handover_id = p_id and stage = h.status and not (owner_checked and seeker_checked)) then
      raise exception '이번 단계 체크리스트를 양쪽 모두 확인해야 다음으로 넘어갈 수 있어요';
    end if;

    if p_to = 'accepted' then
      if not exists (select 1 from public.listings where id = h.listing_id and status = 'active') then
        raise exception '이미 다른 사람과 진행 중이거나 공개되지 않은 매물이에요';
      end if;
      update public.listings set status = 'matched', updated_at = now() where id = h.listing_id;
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

-- 체크리스트 체크 (본인 쪽 칸만, 현재 단계 항목만)
create or replace function public.toggle_checklist(p_item uuid, p_checked boolean)
returns void language plpgsql security definer set search_path = public as $$
declare
  c public.handover_checklist;
  h public.handovers;
begin
  select * into c from public.handover_checklist where id = p_item;
  if c.id is null then raise exception '항목을 찾을 수 없어요'; end if;
  select * into h from public.handovers where id = c.handover_id;
  if h.status <> c.stage then raise exception '지금 단계의 항목만 체크할 수 있어요'; end if;

  if auth.uid() = h.owner_id then
    update public.handover_checklist set owner_checked = p_checked where id = p_item;
  elsif auth.uid() = h.seeker_id then
    update public.handover_checklist set seeker_checked = p_checked where id = p_item;
  else
    raise exception '권한이 없어요';
  end if;
end;
$$;

-- 함수 실행 권한: 로그인 사용자만 (is_admin 은 RLS 정책에서 쓰이므로 anon 도 허용)
revoke execute on function
  public.start_conversation(uuid),
  public.submit_verification(uuid, text[]),
  public.review_verification(uuid, boolean, text),
  public.admin_set_listing_hidden(uuid, boolean),
  public.request_handover(uuid),
  public.advance_handover(uuid, public.handover_status, text, date),
  public.toggle_checklist(uuid, boolean)
from public, anon;
grant execute on function
  public.start_conversation(uuid),
  public.submit_verification(uuid, text[]),
  public.review_verification(uuid, boolean, text),
  public.admin_set_listing_hidden(uuid, boolean),
  public.request_handover(uuid),
  public.advance_handover(uuid, public.handover_status, text, date),
  public.toggle_checklist(uuid, boolean)
to authenticated;
revoke execute on function public.handle_new_user(), public.touch_conversation() from public, anon, authenticated;

-- ---------- STORAGE ----------
insert into storage.buckets (id, name, public)
values ('listing-photos', 'listing-photos', true),
       ('verification-docs', 'verification-docs', false)
on conflict (id) do nothing;

-- 매물 사진: 본인 폴더({user_id}/...)에만 업로드·삭제, 읽기는 공개 URL
create policy "listing-photos: 본인 폴더 업로드" on storage.objects for insert to authenticated
  with check (bucket_id = 'listing-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "listing-photos: 본인 폴더 삭제" on storage.objects for delete to authenticated
  using (bucket_id = 'listing-photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- 인증 서류: 비공개. 본인 업로드, 읽기는 본인·관리자만
create policy "verification-docs: 본인 폴더 업로드" on storage.objects for insert to authenticated
  with check (bucket_id = 'verification-docs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "verification-docs: 본인/관리자 읽기" on storage.objects for select to authenticated
  using (bucket_id = 'verification-docs'
         and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- ---------- REALTIME ----------
alter publication supabase_realtime add table public.messages;
