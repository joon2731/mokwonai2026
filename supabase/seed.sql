-- =====================================================================
-- 시연용 예시 데이터 (마이그레이션 실행 후 SQL Editor 에서 Run)
-- 여러 번 실행해도 중복으로 들어가지 않는다.
--
-- 데모 계정 (공통 비밀번호: bangbatong-demo-2026)
--   owner@demo.test   — 양도인 (예시 매물 6개 등록, 실거주 인증됨)
--   seeker@demo.test  — 입주 희망자
--   admin@demo.test   — 관리자
-- ⚠️ 실제 서비스로 공개하기 전에는 이 계정들을 삭제할 것.
-- =====================================================================

-- ---------- 데모 계정 ----------
do $$
declare
  u record;
begin
  for u in
    select * from (values
      ('11111111-1111-1111-1111-111111111111'::uuid, 'owner@demo.test',  '도안동 자취러'),
      ('22222222-2222-2222-2222-222222222222'::uuid, 'seeker@demo.test', '방 구하는 새내기'),
      ('33333333-3333-3333-3333-333333333333'::uuid, 'admin@demo.test',  '방바통 관리자')
    ) as t(id, email, nickname)
  loop
    if not exists (select 1 from auth.users where id = u.id) then
      insert into auth.users (
        instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
        raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
        confirmation_token, email_change, email_change_token_new, recovery_token
      ) values (
        '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
        extensions.crypt('bangbatong-demo-2026', extensions.gen_salt('bf')), now(),
        '{"provider":"email","providers":["email"]}'::jsonb,
        jsonb_build_object('nickname', u.nickname), now(), now(),
        '', '', '', ''
      );
      insert into auth.identities (
        id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at
      ) values (
        gen_random_uuid(), u.id, u.id::text, 'email',
        jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
        now(), now(), now()
      );
    end if;
  end loop;
end $$;

-- 프로필 (회원가입 트리거가 만들지만, 혹시 없을 때를 대비)
insert into public.profiles (id, nickname) values
  ('11111111-1111-1111-1111-111111111111', '도안동 자취러'),
  ('22222222-2222-2222-2222-222222222222', '방 구하는 새내기'),
  ('33333333-3333-3333-3333-333333333333', '방바통 관리자')
on conflict (id) do nothing;

update public.profiles set verified_at = coalesce(verified_at, now())
 where id = '11111111-1111-1111-1111-111111111111';
update public.profiles set role = 'admin'
 where id = '33333333-3333-3333-3333-333333333333';

-- ---------- 예시 매물 (목원대 주변) ----------
insert into public.listings (
  id, owner_id, deal_type, status, verified, title, description, address_public, lat, lng, room_type,
  deposit, monthly_rent, maintenance_fee, lease_end_date, available_from, area_m2, floor, options, landlord_consent
) values
  ('a0000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'transfer', 'active', true,
   '목원대 정문 도보 5분, 풀옵션 원룸 양도',
   E'졸업하면서 이사 가게 되어 남은 계약 넘겨드려요.\n햇빛 잘 들고 조용한 편이에요. 집주인분도 양도 OK 하셨어요.',
   '대전 서구 도안동', 36.3262, 127.3365, '원룸',
   300, 38, 5, current_date + interval '7 months', current_date + interval '14 days', 19.8, 3,
   '["에어컨","냉장고","세탁기","인덕션/가스레인지","침대","책상","인터넷/와이파이"]', 'agreed'),

  ('a0000000-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'transfer', 'active', true,
   '도안동 신축 오피스텔, 4개월 남음',
   E'교환학생으로 출국하게 되어 급하게 넘겨요. 신축이라 깨끗하고 엘리베이터 있어요.',
   '대전 서구 도안동', 36.3301, 127.3412, '오피스텔',
   500, 45, 8, current_date + interval '4 months', current_date + interval '7 days', 23.1, 7,
   '["에어컨","냉장고","세탁기","전자레인지","인덕션/가스레인지","엘리베이터","주차"]', 'agreed'),

  ('a0000000-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', 'sublease', 'active', true,
   '방학 동안만! 관저동 원룸 전대 (2개월)',
   E'방학 동안 본가에 내려가서 2개월만 전대해요. 집주인 동의서 받아둘 예정이에요.\n가구 다 있어서 몸만 오시면 돼요.',
   '대전 서구 관저동', 36.3009, 127.3372, '원룸',
   100, 35, 5, current_date + interval '2 months' + interval '10 days', current_date + interval '10 days', 16.5, 2,
   '["에어컨","냉장고","침대","책상","옷장"]', 'not_yet'),

  ('a0000000-0000-0000-0000-000000000004', '11111111-1111-1111-1111-111111111111', 'transfer', 'active', true,
   '가수원동 투룸, 룸메이트랑 살기 좋아요',
   E'둘이 살던 투룸인데 둘 다 이사 가게 됐어요. 방 크기 비슷하고 거실 있어요.',
   '대전 서구 가수원동', 36.3082, 127.3519, '투룸',
   1000, 55, 7, current_date + interval '10 months', current_date + interval '1 month', 39.6, 4,
   '["에어컨","냉장고","세탁기","인덕션/가스레인지","인터넷/와이파이","반려동물 가능"]', 'agreed'),

  ('a0000000-0000-0000-0000-000000000005', '11111111-1111-1111-1111-111111111111', 'transfer', 'active', true,
   '정림동 저렴한 원룸, 1년 이상 남음',
   E'회사 발령으로 이사 가요. 월세 저렴하고 버스 정류장 바로 앞이에요.',
   '대전 서구 정림동', 36.3140, 127.3634, '원룸',
   200, 30, 3, current_date + interval '14 months', current_date + interval '3 weeks', 18.0, 1,
   '["냉장고","세탁기","책상","옷장"]', 'agreed'),

  ('a0000000-0000-0000-0000-000000000006', '11111111-1111-1111-1111-111111111111', 'sublease', 'active', true,
   '도안 호수공원 근처 오피스텔 전대 5개월',
   E'인턴 기간 동안 서울에 있어서 전대해요. 보증금은 계약서에 반환 조건 꼭 적을게요.',
   '대전 서구 도안동', 36.3215, 127.3460, '오피스텔',
   300, 50, 10, current_date + interval '5 months', current_date + interval '5 days', 25.4, 11,
   '["에어컨","냉장고","세탁기","전자레인지","침대","엘리베이터","인터넷/와이파이"]', 'not_yet')
on conflict (id) do nothing;

insert into public.listing_private (listing_id, address_detail) values
  ('a0000000-0000-0000-0000-000000000001', '도안빌 302호 (예시)'),
  ('a0000000-0000-0000-0000-000000000002', '도안스퀘어 708호 (예시)'),
  ('a0000000-0000-0000-0000-000000000003', '관저하우스 201호 (예시)'),
  ('a0000000-0000-0000-0000-000000000004', '가수원맨션 401호 (예시)'),
  ('a0000000-0000-0000-0000-000000000005', '정림원룸 102호 (예시)'),
  ('a0000000-0000-0000-0000-000000000006', '호수뷰 오피스텔 1103호 (예시)')
on conflict (listing_id) do nothing;
