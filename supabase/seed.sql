-- =====================================================================
-- 방바통 시연용 시드 데이터 (전체)
-- 마이그레이션 3개(init → enhancement → trust_policy) 실행 후 SQL Editor 에서 Run.
-- 로컬 CLI 라면 `supabase db reset` 시 자동 실행된다.
--
-- ⚠️ 실행하면 기존 데모 계정(@demo.test)과 그 계정의 매물·채팅·교대 기록을 모두 지우고 새로 만든다.
--    (시연 연습 후 처음 상태로 되돌릴 때도 이 파일을 다시 실행하면 된다)
--
-- 데모 계정 공통 비밀번호: bangbatong-demo-2026
--   owner@demo.test    도안동 자취러   양도인 A — 매물 1개(슬롯 1개 여유) + 교대 요청 2건 대기
--   seeker@demo.test   방 구하는 새내기 입주 희망자 B — 채팅 2개(안 읽음), 교대 요청 1건, 찜 3개
--   admin@demo.test    방바통 관리자   관리자 — 인증 심사 대기 1건
--   owner2@demo.test   관저동 자취러   양도인 (매물 2개 = 슬롯 가득)
--   owner3@demo.test   정림동 대학생   양도인 (매물 2개)
--   owner4@demo.test   봉명동 직장인   양도인 (매물 2개, 그중 1개 교대 진행 중)
--   owner5@demo.test   도안동 졸업생   양도인 (매물 2개)
--   owner6@demo.test   갈마동 룸메이트 양도인 (매물 2개)
--   owner7@demo.test   탄방동 연수생   양도인 (전대 매물 2개)
--   hana@demo.test     하나           양도인 (매물 2개 + 거래 완료 1개)
--   jiwoo@demo.test    지우           양도인 (인증된 매물 1개 + 인증 심사 대기 1개 → 배지가 매물 단위임을 보여줌)
--   minsu@demo.test    민수           입주 희망자 (교대 완료 1건, 요청 2건)
--   taeyang@demo.test  태양           입주 희망자 (교대 진행 중 1건)
--
-- 날짜는 모두 '한국 시간 오늘' 기준. 계약 만료일은 "N개월 + 7일"로 잡아서,
-- 시드를 넣고 일주일 동안은 제목의 "N개월"과 화면의 "N개월 남음"이 일치한다.
-- 매물 사진은 Unsplash 무료 이미지(https://unsplash.com/license) URL 을 사용한다.
-- =====================================================================

-- ---------- 0. 기존 데모 데이터 초기화 ----------
-- auth.users 를 지우면 profiles → 매물·채팅·교대·찜·인증 기록이 연쇄 삭제된다.
-- (데모 관리자가 일반 사용자 매물을 심사한 기록이 있으면 심사자만 비워 둔다)
update public.verifications set reviewed_by = null
 where reviewed_by in (select id from auth.users where email like '%@demo.test');
delete from auth.users where email like '%@demo.test';

-- 한국 시간 기준 날짜 도우미 (이 실행 세션에서만 존재)
create or replace function pg_temp.d(p_months int, p_days int default 0)
returns date language sql as $$
  select ((timezone('Asia/Seoul', now()))::date
          + make_interval(months => p_months) + make_interval(days => p_days))::date;
$$;
create or replace function pg_temp.img(p_id text)
returns text language sql as $$
  select 'https://images.unsplash.com/' || p_id || '?w=1000&q=70&auto=format&fit=crop';
$$;

-- ---------- 1. 데모 계정 ----------
do $$
declare
  u record;
begin
  for u in
    select * from (values
      ('11111111-1111-1111-1111-111111111111'::uuid, 'owner@demo.test',   '도안동 자취러'),
      ('22222222-2222-2222-2222-222222222222'::uuid, 'seeker@demo.test',  '방 구하는 새내기'),
      ('33333333-3333-3333-3333-333333333333'::uuid, 'admin@demo.test',   '방바통 관리자'),
      ('44444444-4444-4444-4444-444444444444'::uuid, 'hana@demo.test',    '하나'),
      ('55555555-5555-5555-5555-555555555555'::uuid, 'minsu@demo.test',   '민수'),
      ('66666666-6666-6666-6666-666666666666'::uuid, 'jiwoo@demo.test',   '지우'),
      ('77777777-7777-7777-7777-777777777777'::uuid, 'taeyang@demo.test', '태양'),
      ('88888888-8888-8888-8888-888888888888'::uuid, 'owner2@demo.test',  '관저동 자취러'),
      ('99999999-9999-9999-9999-999999999999'::uuid, 'owner3@demo.test',  '정림동 대학생'),
      ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::uuid, 'owner4@demo.test',  '봉명동 직장인'),
      ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'::uuid, 'owner5@demo.test',  '도안동 졸업생'),
      ('cccccccc-cccc-cccc-cccc-cccccccccccc'::uuid, 'owner6@demo.test',  '갈마동 룸메이트'),
      ('dddddddd-dddd-dddd-dddd-dddddddddddd'::uuid, 'owner7@demo.test',  '탄방동 연수생')
    ) as t(id, email, nickname)
  loop
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, email_change, email_change_token_new, recovery_token
    ) values (
      '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
      extensions.crypt('bangbatong-demo-2026', extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('nickname', u.nickname), now() - interval '40 days', now(),
      '', '', '', ''
    );
    insert into auth.identities (
      id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at
    ) values (
      gen_random_uuid(), u.id, u.id::text, 'email',
      jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
      now(), now(), now()
    );
  end loop;
end $$;

-- 프로필은 회원가입 트리거(handle_new_user)가 만든다. 관리자 지정만 따로.
update public.profiles set role = 'admin' where id = '33333333-3333-3333-3333-333333333333';

-- ---------- 2. 매물 (계정당 활성 매물 최대 2개 정책을 지켜서 배치) ----------
insert into public.listings (
  id, owner_id, deal_type, status, verified, title, description, address_public, lat, lng, room_type,
  deposit, monthly_rent, maintenance_fee, lease_end_date, available_from, area_m2, floor, options, landlord_consent, created_at
) values
  -- owner (도안동 자취러) — 대표 시연 매물 1개
  ('a0000000-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'transfer', 'active', true,
   '도안동 신축 오피스텔, 4개월 남음',
   E'교환학생으로 출국하게 되어 급하게 넘겨요. 신축이라 깨끗하고 엘리베이터 있어요.\n관리비에 수도·인터넷 포함이에요.',
   '대전 서구 도안동', 36.3301, 127.3412, '오피스텔',
   500, 45, 8, pg_temp.d(4, 7), pg_temp.d(0, 7), 23.1, 7,
   '["에어컨","냉장고","세탁기","전자레인지","인덕션/가스레인지","엘리베이터","주차"]', 'agreed', now() - interval '6 days'),

  -- owner2 (관저동 자취러)
  ('a0000000-0000-0000-0000-000000000003', '88888888-8888-8888-8888-888888888888', 'sublease', 'active', true,
   '방학 동안만! 관저동 원룸 전대 (2개월)',
   E'방학 동안 본가에 내려가서 2개월만 전대해요. 집주인 동의서 받아둘 예정이에요.\n가구 다 있어서 몸만 오시면 돼요.',
   '대전 서구 관저동', 36.3009, 127.3372, '원룸',
   100, 35, 5, pg_temp.d(2, 7), pg_temp.d(0, 10), 16.5, 2,
   '["에어컨","냉장고","침대","책상","옷장","행거/수납장 무상 인계","암막커튼/침구 인계","책상/의자 무상 인계"]', 'not_yet', now() - interval '3 days'),
  ('a0000000-0000-0000-0000-000000000017', '88888888-8888-8888-8888-888888888888', 'transfer', 'active', true,
   '관저동 투룸 + 주차 가능, 1년 이상 남음',
   E'가족이 이사 가게 되어 양도합니다. 주차 1대 가능, 베란다 있어요.',
   '대전 서구 관저동', 36.2990, 127.3330, '투룸',
   2000, 50, 7, pg_temp.d(16, 7), pg_temp.d(0, 42), 46.0, 2,
   '["에어컨","냉장고","세탁기","인덕션/가스레인지","주차","반려동물 가능"]', 'agreed', now() - interval '15 days'),

  -- owner3 (정림동 대학생)
  ('a0000000-0000-0000-0000-000000000005', '99999999-9999-9999-9999-999999999999', 'transfer', 'active', true,
   '정림동 저렴한 원룸, 1년 이상 남음',
   E'기숙사에 붙어서 이사 가요. 월세 저렴하고 버스 정류장 바로 앞이에요.',
   '대전 서구 정림동', 36.3140, 127.3634, '원룸',
   200, 30, 3, pg_temp.d(14, 7), pg_temp.d(0, 21), 18.0, 1,
   '["냉장고","세탁기","책상","옷장"]', 'agreed', now() - interval '8 days'),
  ('a0000000-0000-0000-0000-000000000004', '99999999-9999-9999-9999-999999999999', 'transfer', 'active', true,
   '가수원동 투룸, 룸메이트랑 살기 좋아요',
   E'둘이 살던 투룸인데 둘 다 이사 가게 됐어요. 방 크기 비슷하고 거실 있어요.',
   '대전 서구 가수원동', 36.3170, 127.3500, '투룸',   -- 목원대에서 약 1.5km
   1000, 55, 7, pg_temp.d(10, 7), pg_temp.d(1, 0), 39.6, 4,
   '["에어컨","냉장고","세탁기","인덕션/가스레인지","인터넷/와이파이","반려동물 가능"]', 'agreed', now() - interval '10 days'),

  -- owner4 (봉명동 직장인)
  ('a0000000-0000-0000-0000-000000000015', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'transfer', 'active', true,
   '유성 봉명동 오피스텔, 유성온천역 3분',
   E'회사 근처로 이사 가요. 역세권이라 출퇴근·통학 편해요.',
   '대전 유성구 봉명동', 36.3550, 127.3480, '오피스텔',
   500, 50, 8, pg_temp.d(12, 7), pg_temp.d(1, 0), 26.0, 8,
   '["에어컨","냉장고","세탁기","전자레인지","인덕션/가스레인지","엘리베이터","주차","인터넷/와이파이"]', 'agreed', now() - interval '4 days'),
  ('a0000000-0000-0000-0000-000000000011', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'transfer', 'matched', true,
   '가장동 원룸 양도 (교대 진행 중)',
   E'회사 발령으로 양도합니다. 지금 다른 분과 교대 진행 중이에요.',
   '대전 서구 가장동', 36.3330, 127.3830, '원룸',
   200, 32, 4, pg_temp.d(9, 7), pg_temp.d(0, 20), 17.0, 4,
   '["에어컨","냉장고","세탁기","책상"]', 'agreed', now() - interval '12 days'),

  -- owner5 (도안동 졸업생)
  ('a0000000-0000-0000-0000-000000000001', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'transfer', 'active', true,
   '목원대 정문 도보 5분, 풀옵션 원룸 양도',
   E'졸업하면서 이사 가게 되어 남은 계약 넘겨드려요.\n햇빛 잘 들고 조용한 편이에요. 집주인분도 양도 OK 하셨어요.',
   '대전 서구 도안동', 36.3262, 127.3365, '원룸',
   300, 38, 5, pg_temp.d(7, 7), pg_temp.d(0, 14), 19.8, 3,
   '["에어컨","냉장고","세탁기","인덕션/가스레인지","침대","책상","인터넷/와이파이","전자레인지 무상 인계","행거/수납장 무상 인계","인터넷/와이파이 승계 가능"]', 'agreed', now() - interval '9 days'),
  ('a0000000-0000-0000-0000-000000000006', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'sublease', 'active', true,
   '도안 호수공원 근처 오피스텔 전대 5개월',
   E'인턴 기간 동안 서울에 있어서 전대해요. 보증금은 계약서에 반환 조건 꼭 적을게요.',
   '대전 서구 도안동', 36.3215, 127.3460, '오피스텔',
   300, 50, 10, pg_temp.d(5, 7), pg_temp.d(0, 5), 25.4, 11,
   '["에어컨","냉장고","세탁기","전자레인지","침대","엘리베이터","인터넷/와이파이"]', 'not_yet', now() - interval '2 days'),

  -- owner6 (갈마동 룸메이트)
  ('a0000000-0000-0000-0000-000000000008', 'cccccccc-cccc-cccc-cccc-cccccccccccc', 'transfer', 'active', true,
   '갈마동 투룸, 거실 넓고 채광 좋아요',
   E'친구랑 둘이 살던 집이에요. 방 2개 크기 비슷해서 룸메이트 구하기 좋아요.\n지하철 갈마역 도보 7분.',
   '대전 서구 갈마동', 36.3530, 127.3740, '투룸',
   1000, 60, 8, pg_temp.d(11, 7), pg_temp.d(1, 0), 42.0, 3,
   '["에어컨","냉장고","세탁기","인덕션/가스레인지","전자레인지","인터넷/와이파이"]', 'agreed', now() - interval '5 days'),
  ('a0000000-0000-0000-0000-000000000010', 'cccccccc-cccc-cccc-cccc-cccccccccccc', 'transfer', 'active', true,
   '월평동 원룸, 관리비 저렴 (반려동물 OK)',
   E'룸메이트가 살던 방이에요. 고양이 키우면서 살아서 반려동물 가능해요(집주인 허락).\n관리비 3만원, 주변에 마트·병원 다 있어요.',
   '대전 서구 월평동', 36.3600, 127.3700, '원룸',
   300, 33, 3, pg_temp.d(6, 7), pg_temp.d(0, 14), 20.0, 1,
   '["에어컨","냉장고","세탁기","반려동물 가능"]', 'agreed', now() - interval '9 days'),

  -- owner7 (탄방동 연수생)
  ('a0000000-0000-0000-0000-000000000009', 'dddddddd-dddd-dddd-dddd-dddddddddddd', 'sublease', 'active', true,
   '탄방동 오피스텔 3개월 단기 전대',
   E'해외 연수 3개월 동안만 전대해요. 집주인 동의서 받아뒀어요.\n가구·가전 다 있고 관리비에 인터넷 포함이에요.',
   '대전 서구 탄방동', 36.3440, 127.3930, '오피스텔',
   200, 48, 10, pg_temp.d(3, 7), pg_temp.d(0, 5), 22.0, 9,
   '["에어컨","냉장고","세탁기","전자레인지","침대","책상","엘리베이터","인터넷/와이파이","암막커튼/침구 인계","소형 가전 저가 양도"]', 'agreed', now() - interval '1 day'),
  ('a0000000-0000-0000-0000-000000000014', 'dddddddd-dddd-dddd-dddd-dddddddddddd', 'sublease', 'active', true,
   '용문동 원룸 방학 전대 (2개월)',
   E'연수 가기 전까지 살던 용문동 원룸이에요. 두 달 동안만 전대하고, 동의서는 교대 진행 때 드릴게요.',
   '대전 서구 용문동', 36.3380, 127.3930, '원룸',
   100, 30, 3, pg_temp.d(2, 7), pg_temp.d(0, 21), 15.0, 2,
   '["냉장고","침대","책상","옷장"]', 'not_yet', now() - interval '3 days'),

  -- hana — 활성 2개 + 거래 완료 1개(완료는 슬롯에 포함되지 않음)
  ('a0000000-0000-0000-0000-000000000007', '44444444-4444-4444-4444-444444444444', 'transfer', 'active', true,
   '배재대 앞 깔끔한 원룸, 바로 입주 가능',
   E'편입하면서 서울로 올라가게 됐어요. 도배·장판 1년 전에 새로 했어요.\n집주인분이 근처에 사셔서 수리 요청 빠르게 해주세요.',
   '대전 서구 도마동', 36.3238, 127.3693, '원룸',
   300, 35, 5, pg_temp.d(8, 7), pg_temp.d(0, 3), 18.5, 2,
   '["에어컨","냉장고","세탁기","인덕션/가스레인지","책상","옷장","인터넷/와이파이"]', 'agreed', now() - interval '2 days'),
  ('a0000000-0000-0000-0000-000000000016', '44444444-4444-4444-4444-444444444444', 'transfer', 'active', true,
   '충남대 궁동 원룸, 학교 정문 5분',
   E'편입 전까지 살던 궁동 방도 같이 넘겨요. 궁동 먹자골목 가깝고 조용한 골목이에요.',
   '대전 유성구 궁동', 36.3640, 127.3460, '원룸',
   300, 37, 5, pg_temp.d(5, 7), pg_temp.d(0, 10), 19.0, 3,
   '["에어컨","냉장고","세탁기","책상","인터넷/와이파이"]', 'agreed', now() - interval '7 days'),
  ('a0000000-0000-0000-0000-000000000013', '44444444-4444-4444-4444-444444444444', 'transfer', 'closed', true,
   '둔산동 오피스텔 양도 (거래 완료)',
   E'민수님께 잘 넘겨드렸어요. 감사합니다!',
   '대전 서구 둔산동', 36.3510, 127.3850, '오피스텔',
   500, 55, 10, pg_temp.d(7, 7), pg_temp.d(0, -5), 24.0, 12,
   '["에어컨","냉장고","세탁기","전자레인지","엘리베이터","주차"]', 'agreed', now() - interval '30 days'),

  -- jiwoo — 인증된 매물 1개 + 인증 심사 대기 1개 (같은 사람이라도 배지는 매물마다 다르다)
  ('a0000000-0000-0000-0000-000000000018', '66666666-6666-6666-6666-666666666666', 'transfer', 'active', true,
   '도안동 쓰리룸, 셰어하우스로 딱',
   E'셋이 살던 집이에요. 방 3개 + 거실 + 욕실 2개라 셰어하기 좋아요.',
   '대전 서구 도안동', 36.3240, 127.3430, '쓰리룸 이상',
   3000, 90, 15, pg_temp.d(10, 7), pg_temp.d(2, 0), 72.0, 6,
   '["에어컨","냉장고","세탁기","인덕션/가스레인지","엘리베이터","주차"]', 'agreed', now() - interval '20 days'),
  ('a0000000-0000-0000-0000-000000000012', '66666666-6666-6666-6666-666666666666', 'transfer', 'pending_verification', false,
   '내동 신축 원룸, 6개월 양도',
   E'이직으로 이사 갑니다. 신축 2년차라 깨끗해요. (실거주 인증 심사 중)',
   '대전 서구 내동', 36.3310, 127.3940, '원룸',
   500, 42, 6, pg_temp.d(6, 7), pg_temp.d(1, 0), 21.5, 5,
   '["에어컨","냉장고","세탁기","인덕션/가스레인지","엘리베이터"]', 'not_yet', now() - interval '6 hours');

insert into public.listing_private (listing_id, address_detail) values
  ('a0000000-0000-0000-0000-000000000001', '도안빌 302호 (예시)'),
  ('a0000000-0000-0000-0000-000000000002', '도안스퀘어 708호 (예시)'),
  ('a0000000-0000-0000-0000-000000000003', '관저하우스 201호 (예시)'),
  ('a0000000-0000-0000-0000-000000000004', '가수원맨션 401호 (예시)'),
  ('a0000000-0000-0000-0000-000000000005', '정림원룸 102호 (예시)'),
  ('a0000000-0000-0000-0000-000000000006', '호수뷰 오피스텔 1103호 (예시)'),
  ('a0000000-0000-0000-0000-000000000007', '도마빌라 203호 (예시)'),
  ('a0000000-0000-0000-0000-000000000008', '갈마하이츠 301호 (예시)'),
  ('a0000000-0000-0000-0000-000000000009', '탄방센트럴 905호 (예시)'),
  ('a0000000-0000-0000-0000-000000000010', '월평하우스 101호 (예시)'),
  ('a0000000-0000-0000-0000-000000000011', '가장원룸 402호 (예시)'),
  ('a0000000-0000-0000-0000-000000000012', '내동스테이 502호 (예시)'),
  ('a0000000-0000-0000-0000-000000000013', '둔산타워 1203호 (예시)'),
  ('a0000000-0000-0000-0000-000000000014', '용문하우스 202호 (예시)'),
  ('a0000000-0000-0000-0000-000000000015', '봉명스퀘어 806호 (예시)'),
  ('a0000000-0000-0000-0000-000000000016', '궁동원룸 301호 (예시)'),
  ('a0000000-0000-0000-0000-000000000017', '관저그린 201호 (예시)'),
  ('a0000000-0000-0000-0000-000000000018', '도안파크 601호 (예시)');

-- ---------- 3. 매물 사진 (Unsplash 샘플, 매물당 2장) ----------
insert into public.listing_photos (listing_id, storage_path, sort_order)
select ('a0000000-0000-0000-0000-0000000000' || lpad(p.n::text, 2, '0'))::uuid, pg_temp.img(p.photo), p.ord
  from (values
    (1,  'photo-1522771739844-6a9f6d5f14af', 0), (1,  'photo-1484154218962-a197022b5858', 1),
    (2,  'photo-1631049307264-da0ec9d70304', 0), (2,  'photo-1536376072261-38c75010e6c9', 1),
    (3,  'photo-1615874959474-d609969a20ed', 0), (3,  'photo-1586023492125-27b2c045efd7', 1),
    (4,  'photo-1502672260266-1c1ef2d93688', 0), (4,  'photo-1595526114035-0d45ed16cfbf', 1),
    (5,  'photo-1630699144867-37acec97df5a', 0), (5,  'photo-1540518614846-7eded433c457', 1),
    (6,  'photo-1493809842364-78817add7ffb', 0), (6,  'photo-1616594039964-ae9021a400a0', 1),
    (7,  'photo-1595526114035-0d45ed16cfbf', 0), (7,  'photo-1484154218962-a197022b5858', 1),
    (8,  'photo-1522708323590-d24dbb6b0267', 0), (8,  'photo-1567767292278-a4f21aa2d36e', 1),
    (9,  'photo-1536376072261-38c75010e6c9', 0), (9,  'photo-1631049307264-da0ec9d70304', 1),
    (10, 'photo-1586023492125-27b2c045efd7', 0), (10, 'photo-1615874959474-d609969a20ed', 1),
    (11, 'photo-1522771739844-6a9f6d5f14af', 0), (11, 'photo-1630699144867-37acec97df5a', 1),
    (12, 'photo-1505693416388-ac5ce068fe85', 0), (12, 'photo-1484154218962-a197022b5858', 1),
    (13, 'photo-1598928506311-c55ded91a20c', 0), (13, 'photo-1560185007-cde436f6a4d0', 1),
    (14, 'photo-1540518614846-7eded433c457', 0), (14, 'photo-1502672260266-1c1ef2d93688', 1),
    (15, 'photo-1600210492486-724fe5c67fb0', 0), (15, 'photo-1617806118233-18e1de247200', 1),
    (16, 'photo-1616594039964-ae9021a400a0', 0), (16, 'photo-1522708323590-d24dbb6b0267', 1),
    (17, 'photo-1560448204-e02f11c3d0e2', 0), (17, 'photo-1595526114035-0d45ed16cfbf', 1),
    (18, 'photo-1554995207-c18c203602cb', 0), (18, 'photo-1560185007-cde436f6a4d0', 1)
  ) as p(n, photo, ord);

-- ---------- 4. 실거주 인증 기록 (배지는 '승인된 인증 기록이 있는 매물'에만) ----------
insert into public.verifications (user_id, listing_id, doc_paths, status, reviewed_by, reviewed_at, created_at)
select l.owner_id, l.id, '{}', 'approved', '33333333-3333-3333-3333-333333333333',
       l.created_at + interval '1 day', l.created_at + interval '2 hours'
  from public.listings l
 where l.id::text like 'a0000000-0000-0000-0000-0000000000%' and l.verified;

insert into public.verifications (id, user_id, listing_id, doc_paths, status, created_at) values
  ('e0000000-0000-0000-0000-000000000001', '66666666-6666-6666-6666-666666666666',
   'a0000000-0000-0000-0000-000000000012',
   array['66666666-6666-6666-6666-666666666666/a0000000-0000-0000-0000-000000000012/contract-demo.pdf'],
   'pending', now() - interval '6 hours');

update public.profiles p set verified_at = now() - interval '20 days'
 where exists (select 1 from public.listings l where l.owner_id = p.id and l.verified);

-- ---------- 5. 찜 ----------
insert into public.favorites (user_id, listing_id) values
  ('22222222-2222-2222-2222-222222222222', 'a0000000-0000-0000-0000-000000000002'),
  ('22222222-2222-2222-2222-222222222222', 'a0000000-0000-0000-0000-000000000007'),
  ('22222222-2222-2222-2222-222222222222', 'a0000000-0000-0000-0000-000000000009'),
  ('55555555-5555-5555-5555-555555555555', 'a0000000-0000-0000-0000-000000000003'),
  ('77777777-7777-7777-7777-777777777777', 'a0000000-0000-0000-0000-000000000005');

-- ---------- 6. 대화방 + 메시지 ----------
insert into public.conversations (id, listing_id, owner_id, seeker_id, created_at) values
  -- seeker ↔ 하나 (배재대 앞 도마동 원룸) — 안 읽은 메시지 2개
  ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000007',
   '44444444-4444-4444-4444-444444444444', '22222222-2222-2222-2222-222222222222', now() - interval '1 day'),
  -- seeker ↔ owner (도안동 신축 오피스텔) — 교대 요청함
  ('c0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000002',
   '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', now() - interval '3 days'),
  -- 태양 ↔ owner4 (가장동, 교대 진행 중)
  ('c0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000011',
   'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '77777777-7777-7777-7777-777777777777', now() - interval '10 days'),
  -- 민수 ↔ 하나 (둔산동, 교대 완료)
  ('c0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000013',
   '44444444-4444-4444-4444-444444444444', '55555555-5555-5555-5555-555555555555', now() - interval '25 days'),
  -- 민수 ↔ owner3 (가수원동 투룸, 교대 요청 대기)
  ('c0000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000004',
   '99999999-9999-9999-9999-999999999999', '55555555-5555-5555-5555-555555555555', now() - interval '2 days'),
  -- 민수 ↔ owner (도안동 신축 오피스텔) — seeker 와 같은 방에 경쟁 요청
  ('c0000000-0000-0000-0000-000000000006', 'a0000000-0000-0000-0000-000000000002',
   '11111111-1111-1111-1111-111111111111', '55555555-5555-5555-5555-555555555555', now() - interval '1 day');

insert into public.messages (conversation_id, sender_id, body, read_at, created_at) values
  ('c0000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222',
   '안녕하세요! 배재대 앞 원룸 아직 양도 가능한가요?', now() - interval '23 hours', now() - interval '1 day'),
  ('c0000000-0000-0000-0000-000000000001', '44444444-4444-4444-4444-444444444444',
   '네 아직 가능해요 :) 언제쯤 입주 생각하세요?', now() - interval '22 hours', now() - interval '23 hours'),
  ('c0000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222',
   '다음 주 월요일부터 들어가고 싶어요. 방 한번 볼 수 있을까요?', now() - interval '21 hours', now() - interval '22 hours'),
  ('c0000000-0000-0000-0000-000000000001', '44444444-4444-4444-4444-444444444444',
   '그럼 이번 주 토요일 오후 2시 괜찮으세요? 영상통화로 먼저 보셔도 돼요.', null, now() - interval '3 hours'),
  ('c0000000-0000-0000-0000-000000000001', '44444444-4444-4444-4444-444444444444',
   '집주인분께도 미리 말씀드려 둘게요!', null, now() - interval '2 hours'),

  ('c0000000-0000-0000-0000-000000000002', '22222222-2222-2222-2222-222222222222',
   '오피스텔 관리비에 뭐가 포함돼 있나요?', now() - interval '3 days', now() - interval '3 days'),
  ('c0000000-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111',
   '수도·인터넷 포함이고 전기·가스는 따로예요. 한 달에 평균 5만원 정도 나왔어요.', now() - interval '3 days' + interval '1 hour', now() - interval '3 days' + interval '30 minutes'),
  ('c0000000-0000-0000-0000-000000000002', '22222222-2222-2222-2222-222222222222',
   '감사합니다! 고민해보고 교대 요청 드렸어요 🙏', now() - interval '5 hours', now() - interval '6 hours'),

  ('c0000000-0000-0000-0000-000000000003', '77777777-7777-7777-7777-777777777777',
   '가장동 원룸 교대 요청 드렸어요! 다음 달 초 입주 희망합니다.', now() - interval '10 days', now() - interval '10 days'),
  ('c0000000-0000-0000-0000-000000000003', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
   '수락했어요. 토요일에 방 보러 오세요~', now() - interval '9 days', now() - interval '9 days' - interval '2 hours'),
  ('c0000000-0000-0000-0000-000000000003', '77777777-7777-7777-7777-777777777777',
   '방 너무 좋네요. 진행하고 싶어요!', now() - interval '7 days', now() - interval '7 days'),
  ('c0000000-0000-0000-0000-000000000003', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
   '집주인분께 연락드렸고, 이번 주 안에 답 주신대요.', now() - interval '2 days', now() - interval '2 days'),

  ('c0000000-0000-0000-0000-000000000004', '55555555-5555-5555-5555-555555555555',
   '둔산동 오피스텔 문의드려요!', now() - interval '25 days', now() - interval '25 days'),
  ('c0000000-0000-0000-0000-000000000004', '44444444-4444-4444-4444-444444444444',
   '네 반가워요! 편하게 물어보세요.', now() - interval '25 days', now() - interval '25 days' + interval '20 minutes'),
  ('c0000000-0000-0000-0000-000000000004', '55555555-5555-5555-5555-555555555555',
   '열쇠 잘 받았어요. 덕분에 이사 잘 했습니다 🙏', now() - interval '5 days', now() - interval '5 days'),
  ('c0000000-0000-0000-0000-000000000004', '44444444-4444-4444-4444-444444444444',
   '전입신고 꼭 하시고 잘 지내세요!', now() - interval '5 days', now() - interval '5 days' + interval '1 hour'),

  ('c0000000-0000-0000-0000-000000000005', '55555555-5555-5555-5555-555555555555',
   '가수원동 투룸, 친구랑 같이 살려고 하는데 교대 요청 드렸어요!', null, now() - interval '2 days'),

  ('c0000000-0000-0000-0000-000000000006', '55555555-5555-5555-5555-555555555555',
   '도안동 오피스텔 다음 주에 바로 들어갈 수 있어요. 교대 요청 드렸습니다!', null, now() - interval '20 hours');

update public.conversations c
   set last_message_at = m.max_at
  from (select conversation_id, max(created_at) as max_at from public.messages group by conversation_id) m
 where m.conversation_id = c.id;

-- ---------- 7. 교대 진행 ----------
insert into public.handovers (id, listing_id, owner_id, seeker_id, status, move_in_date, created_at, updated_at) values
  -- 진행 중: 집주인 연락 단계 (owner4 체크함 → 태양 체크하면 다음 단계)
  ('b0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000011',
   'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '77777777-7777-7777-7777-777777777777',
   'landlord_contacted', null, now() - interval '10 days', now() - interval '2 days'),
  -- 완료
  ('b0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000013',
   '44444444-4444-4444-4444-444444444444', '55555555-5555-5555-5555-555555555555',
   'completed', pg_temp.d(0, -5), now() - interval '24 days', now() - interval '5 days'),
  -- 요청 대기: 민수 → owner3 가수원동
  ('b0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000004',
   '99999999-9999-9999-9999-999999999999', '55555555-5555-5555-5555-555555555555',
   'requested', null, now() - interval '2 days', now() - interval '2 days'),
  -- 요청 대기 2건 (같은 매물): owner 가 하나를 수락하면 다른 하나는 자동 취소되고,
  -- 그 사람 채팅방에 "다른 입주 희망자와 교대 진행 중" 배너가 뜬다
  ('b0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000002',
   '11111111-1111-1111-1111-111111111111', '55555555-5555-5555-5555-555555555555',
   'requested', null, now() - interval '20 hours', now() - interval '20 hours'),
  ('b0000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000002',
   '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222',
   'requested', null, now() - interval '6 hours', now() - interval '6 hours');

-- 체크리스트: 수락된 교대(b1 진행 중, b2 완료)만. 둘 다 계약 승계라 승계용 항목.
insert into public.handover_checklist (handover_id, stage, item_key, owner_checked, seeker_checked)
select h.id, i.stage::public.handover_status, i.item_key,
       case when h.id = 'b0000000-0000-0000-0000-000000000002' then true
            when i.stage = 'accepted' then true
            when i.item_key = 'landlord_transfer_consent' then true   -- b1: 양도인만 체크한 상태
            else false end,
       case when h.id = 'b0000000-0000-0000-0000-000000000002' then true
            when i.stage = 'accepted' then true
            else false end
  from public.handovers h
  cross join (values
    ('accepted',           'facility_check'),
    ('landlord_contacted', 'landlord_transfer_consent'),
    ('landlord_approved',  'new_lease_contract'),
    ('contract_signed',    'bills_settlement'),
    ('move_in_scheduled',  'keys_handover'),
    ('move_in_scheduled',  'move_in_report')
  ) as i(stage, item_key)
 where h.id in ('b0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002');

-- 진행 기록 (타임라인)
insert into public.handover_events (handover_id, actor_id, from_status, to_status, note, created_at) values
  ('b0000000-0000-0000-0000-000000000001', '77777777-7777-7777-7777-777777777777', null, 'requested', null, now() - interval '10 days'),
  ('b0000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'requested', 'accepted', '토요일에 방 보러 오세요', now() - interval '9 days'),
  ('b0000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'accepted', 'landlord_contacted', '집주인께 문자로 연락드림', now() - interval '2 days'),

  ('b0000000-0000-0000-0000-000000000002', '55555555-5555-5555-5555-555555555555', null, 'requested', null, now() - interval '24 days'),
  ('b0000000-0000-0000-0000-000000000002', '44444444-4444-4444-4444-444444444444', 'requested', 'accepted', null, now() - interval '23 days'),
  ('b0000000-0000-0000-0000-000000000002', '44444444-4444-4444-4444-444444444444', 'accepted', 'landlord_contacted', null, now() - interval '20 days'),
  ('b0000000-0000-0000-0000-000000000002', '44444444-4444-4444-4444-444444444444', 'landlord_contacted', 'landlord_approved', '집주인 새 계약 OK', now() - interval '18 days'),
  ('b0000000-0000-0000-0000-000000000002', '55555555-5555-5555-5555-555555555555', 'landlord_approved', 'contract_signed', '부동산에서 계약 완료', now() - interval '14 days'),
  ('b0000000-0000-0000-0000-000000000002', '44444444-4444-4444-4444-444444444444', 'contract_signed', 'move_in_scheduled', null, now() - interval '10 days'),
  ('b0000000-0000-0000-0000-000000000002', '55555555-5555-5555-5555-555555555555', 'move_in_scheduled', 'completed', '이사 잘 했어요!', now() - interval '5 days'),

  ('b0000000-0000-0000-0000-000000000003', '55555555-5555-5555-5555-555555555555', null, 'requested', null, now() - interval '2 days'),
  ('b0000000-0000-0000-0000-000000000004', '55555555-5555-5555-5555-555555555555', null, 'requested', null, now() - interval '20 hours'),
  ('b0000000-0000-0000-0000-000000000005', '22222222-2222-2222-2222-222222222222', null, 'requested', null, now() - interval '6 hours');

-- ---------- 결과 확인 ----------
select
  (select count(*) from public.profiles p join auth.users u on u.id = p.id where u.email like '%@demo.test') as demo_accounts,
  (select count(*) from public.listings)       as listings,
  (select count(*) from public.listing_photos) as photos,
  (select count(*) from public.conversations)  as conversations,
  (select count(*) from public.messages)       as messages,
  (select count(*) from public.handovers)      as handovers,
  (select max(cnt) from (select count(*) as cnt from public.listings
                          where status in ('pending_verification','active','matched')
                          group by owner_id) t) as max_active_per_owner;
