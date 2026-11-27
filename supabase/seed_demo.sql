-- =====================================================================
-- 시연용 추가 데이터 (seed.sql 다음에 실행). 여러 번 실행해도 중복되지 않는다.
-- 데모 계정 공통 비밀번호: bangbatong-demo-2026
--   hana@demo.test     하나 — 양도인 (매물 여러 개, 인증됨)
--   jiwoo@demo.test    지우 — 양도인 (인증 심사 대기 중 매물 → 관리자 승인 시연용)
--   minsu@demo.test    민수 — 입주 희망자 (교대 완료 1건)
--   taeyang@demo.test  태양 — 입주 희망자 (교대 진행 중 1건)
--
-- 시연 포인트
--   owner@demo.test  : 교대 요청 2건 대기(수락 시연), 진행 중 교대 1건(집주인 연락 단계)
--   seeker@demo.test : 채팅 2개(안 읽은 메시지 있음), 찜 3개
--   admin@demo.test  : 인증 심사 대기 1건
-- =====================================================================

-- ---------- 추가 데모 계정 ----------
do $$
declare
  u record;
begin
  for u in
    select * from (values
      ('44444444-4444-4444-4444-444444444444'::uuid, 'hana@demo.test',    '하나'),
      ('55555555-5555-5555-5555-555555555555'::uuid, 'minsu@demo.test',   '민수'),
      ('66666666-6666-6666-6666-666666666666'::uuid, 'jiwoo@demo.test',   '지우'),
      ('77777777-7777-7777-7777-777777777777'::uuid, 'taeyang@demo.test', '태양')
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

insert into public.profiles (id, nickname) values
  ('44444444-4444-4444-4444-444444444444', '하나'),
  ('55555555-5555-5555-5555-555555555555', '민수'),
  ('66666666-6666-6666-6666-666666666666', '지우'),
  ('77777777-7777-7777-7777-777777777777', '태양')
on conflict (id) do nothing;

update public.profiles set verified_at = coalesce(verified_at, now() - interval '20 days')
 where id = '44444444-4444-4444-4444-444444444444';

-- ---------- 추가 매물 ----------
insert into public.listings (
  id, owner_id, deal_type, status, verified, title, description, address_public, lat, lng, room_type,
  deposit, monthly_rent, maintenance_fee, lease_end_date, available_from, area_m2, floor, options, landlord_consent, created_at
) values
  ('a0000000-0000-0000-0000-000000000007', '44444444-4444-4444-4444-444444444444', 'transfer', 'active', true,
   '배재대 앞 깔끔한 원룸, 바로 입주 가능',
   E'편입하면서 서울로 올라가게 됐어요. 도배·장판 1년 전에 새로 했어요.\n집주인분이 근처에 사셔서 수리 요청 빠르게 해주세요.',
   '대전 서구 괴정동', 36.3401, 127.3795, '원룸',
   300, 35, 5, current_date + interval '8 months', current_date + interval '3 days', 18.5, 2,
   '["에어컨","냉장고","세탁기","인덕션/가스레인지","책상","옷장","인터넷/와이파이"]', 'agreed', now() - interval '2 days'),

  ('a0000000-0000-0000-0000-000000000008', '44444444-4444-4444-4444-444444444444', 'transfer', 'active', true,
   '갈마동 투룸, 거실 넓고 채광 좋아요',
   E'친구랑 둘이 살던 집이에요. 방 2개 크기 비슷해서 룸메이트 구하기 좋아요.\n지하철 갈마역 도보 7분.',
   '대전 서구 갈마동', 36.3530, 127.3740, '투룸',
   1000, 60, 8, current_date + interval '11 months', current_date + interval '1 month', 42.0, 3,
   '["에어컨","냉장고","세탁기","인덕션/가스레인지","전자레인지","인터넷/와이파이"]', 'agreed', now() - interval '5 days'),

  ('a0000000-0000-0000-0000-000000000009', '44444444-4444-4444-4444-444444444444', 'sublease', 'active', true,
   '탄방동 오피스텔 3개월 단기 전대',
   E'해외 연수 3개월 동안만 전대해요. 집주인 동의서 받아뒀어요.\n가구·가전 다 있고 관리비에 인터넷 포함이에요.',
   '대전 서구 탄방동', 36.3440, 127.3930, '오피스텔',
   200, 48, 10, current_date + interval '3 months' + interval '5 days', current_date + interval '5 days', 22.0, 9,
   '["에어컨","냉장고","세탁기","전자레인지","침대","책상","엘리베이터","인터넷/와이파이"]', 'agreed', now() - interval '1 day'),

  ('a0000000-0000-0000-0000-000000000010', '44444444-4444-4444-4444-444444444444', 'transfer', 'active', true,
   '월평동 원룸, 관리비 저렴 (반려동물 OK)',
   E'고양이 키우면서 살았던 집이라 반려동물 가능해요(집주인 허락).\n관리비 3만원, 주변에 마트·병원 다 있어요.',
   '대전 서구 월평동', 36.3600, 127.3700, '원룸',
   300, 33, 3, current_date + interval '6 months', current_date + interval '2 weeks', 20.0, 1,
   '["에어컨","냉장고","세탁기","반려동물 가능"]', 'agreed', now() - interval '9 days'),

  ('a0000000-0000-0000-0000-000000000011', '11111111-1111-1111-1111-111111111111', 'transfer', 'matched', true,
   '가장동 원룸 양도 (교대 진행 중)',
   E'군 입대로 양도합니다. 지금 다른 분과 교대 진행 중이에요.',
   '대전 서구 가장동', 36.3330, 127.3830, '원룸',
   200, 32, 4, current_date + interval '9 months', current_date + interval '20 days', 17.0, 4,
   '["에어컨","냉장고","세탁기","책상"]', 'agreed', now() - interval '12 days'),

  ('a0000000-0000-0000-0000-000000000012', '66666666-6666-6666-6666-666666666666', 'transfer', 'pending_verification', false,
   '내동 신축 원룸, 6개월 양도',
   E'이직으로 이사 갑니다. 신축 2년차라 깨끗해요. (실거주 인증 심사 중)',
   '대전 서구 내동', 36.3310, 127.3940, '원룸',
   500, 42, 6, current_date + interval '6 months', current_date + interval '1 month', 21.5, 5,
   '["에어컨","냉장고","세탁기","인덕션/가스레인지","엘리베이터"]', 'not_yet', now() - interval '6 hours'),

  ('a0000000-0000-0000-0000-000000000013', '44444444-4444-4444-4444-444444444444', 'transfer', 'closed', true,
   '둔산동 오피스텔 양도 (거래 완료)',
   E'민수님께 잘 넘겨드렸어요. 감사합니다!',
   '대전 서구 둔산동', 36.3510, 127.3850, '오피스텔',
   500, 55, 10, current_date + interval '7 months', current_date - interval '5 days', 24.0, 12,
   '["에어컨","냉장고","세탁기","전자레인지","엘리베이터","주차"]', 'agreed', now() - interval '30 days'),

  ('a0000000-0000-0000-0000-000000000014', '44444444-4444-4444-4444-444444444444', 'sublease', 'active', true,
   '용문동 원룸 방학 전대 (2개월)',
   E'겨울방학 두 달 동안만 전대해요. 집주인께는 말씀드렸고 동의서는 교대 진행 때 드릴게요.',
   '대전 서구 용문동', 36.3380, 127.3930, '원룸',
   100, 30, 3, current_date + interval '2 months', current_date + interval '3 weeks', 15.0, 2,
   '["냉장고","침대","책상","옷장"]', 'not_yet', now() - interval '3 days'),

  ('a0000000-0000-0000-0000-000000000015', '11111111-1111-1111-1111-111111111111', 'transfer', 'active', true,
   '유성 봉명동 오피스텔, 유성온천역 3분',
   E'회사 근처로 이사 가요. 역세권이라 출퇴근·통학 편해요.',
   '대전 유성구 봉명동', 36.3550, 127.3480, '오피스텔',
   500, 50, 8, current_date + interval '12 months', current_date + interval '1 month', 26.0, 8,
   '["에어컨","냉장고","세탁기","전자레인지","인덕션/가스레인지","엘리베이터","주차","인터넷/와이파이"]', 'agreed', now() - interval '4 days'),

  ('a0000000-0000-0000-0000-000000000016', '44444444-4444-4444-4444-444444444444', 'transfer', 'active', true,
   '충남대 궁동 원룸, 학교 정문 5분',
   E'졸업해서 넘겨요. 궁동 먹자골목 가깝고 조용한 골목이에요.',
   '대전 유성구 궁동', 36.3640, 127.3460, '원룸',
   300, 37, 5, current_date + interval '5 months', current_date + interval '10 days', 19.0, 3,
   '["에어컨","냉장고","세탁기","책상","인터넷/와이파이"]', 'agreed', now() - interval '7 days'),

  ('a0000000-0000-0000-0000-000000000017', '11111111-1111-1111-1111-111111111111', 'transfer', 'active', true,
   '관저동 투룸 + 주차 가능, 1년 이상 남음',
   E'가족이 이사 가게 되어 양도합니다. 주차 1대 가능, 베란다 있어요.',
   '대전 서구 관저동', 36.2990, 127.3330, '투룸',
   2000, 50, 7, current_date + interval '16 months', current_date + interval '6 weeks', 46.0, 2,
   '["에어컨","냉장고","세탁기","인덕션/가스레인지","주차","반려동물 가능"]', 'agreed', now() - interval '15 days'),

  ('a0000000-0000-0000-0000-000000000018', '44444444-4444-4444-4444-444444444444', 'transfer', 'active', true,
   '도안동 쓰리룸, 셰어하우스로 딱',
   E'셋이 살던 집이에요. 방 3개 + 거실 + 욕실 2개라 셰어하기 좋아요.',
   '대전 서구 도안동', 36.3240, 127.3430, '쓰리룸 이상',
   3000, 90, 15, current_date + interval '10 months', current_date + interval '2 months', 72.0, 6,
   '["에어컨","냉장고","세탁기","인덕션/가스레인지","엘리베이터","주차"]', 'agreed', now() - interval '20 days')
on conflict (id) do nothing;

insert into public.listing_private (listing_id, address_detail) values
  ('a0000000-0000-0000-0000-000000000007', '괴정빌라 203호 (예시)'),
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
  ('a0000000-0000-0000-0000-000000000018', '도안파크 601호 (예시)')
on conflict (listing_id) do nothing;

-- ---------- 실거주 인증 심사 대기 (관리자 시연용) ----------
insert into public.verifications (id, user_id, listing_id, doc_paths, status, created_at) values
  ('e0000000-0000-0000-0000-000000000001', '66666666-6666-6666-6666-666666666666',
   'a0000000-0000-0000-0000-000000000012',
   array['66666666-6666-6666-6666-666666666666/a0000000-0000-0000-0000-000000000012/contract-demo.pdf'],
   'pending', now() - interval '6 hours')
on conflict (id) do nothing;

-- ---------- 찜 ----------
insert into public.favorites (user_id, listing_id) values
  ('22222222-2222-2222-2222-222222222222', 'a0000000-0000-0000-0000-000000000002'),
  ('22222222-2222-2222-2222-222222222222', 'a0000000-0000-0000-0000-000000000007'),
  ('22222222-2222-2222-2222-222222222222', 'a0000000-0000-0000-0000-000000000009'),
  ('55555555-5555-5555-5555-555555555555', 'a0000000-0000-0000-0000-000000000003'),
  ('77777777-7777-7777-7777-777777777777', 'a0000000-0000-0000-0000-000000000005')
on conflict do nothing;

-- ---------- 대화방 ----------
insert into public.conversations (id, listing_id, owner_id, seeker_id, created_at) values
  -- seeker ↔ 하나 (괴정동 원룸)
  ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000007',
   '44444444-4444-4444-4444-444444444444', '22222222-2222-2222-2222-222222222222', now() - interval '1 day'),
  -- seeker ↔ owner (도안동 신축 오피스텔)
  ('c0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000002',
   '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', now() - interval '3 days'),
  -- 태양 ↔ owner (가장동, 교대 진행 중)
  ('c0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000011',
   '11111111-1111-1111-1111-111111111111', '77777777-7777-7777-7777-777777777777', now() - interval '10 days'),
  -- 민수 ↔ 하나 (둔산동, 교대 완료)
  ('c0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000013',
   '44444444-4444-4444-4444-444444444444', '55555555-5555-5555-5555-555555555555', now() - interval '25 days'),
  -- 민수 ↔ owner (가수원동 투룸, 교대 요청 대기)
  ('c0000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000004',
   '11111111-1111-1111-1111-111111111111', '55555555-5555-5555-5555-555555555555', now() - interval '2 days')
on conflict do nothing;

-- ---------- 메시지 ----------
insert into public.messages (id, conversation_id, sender_id, body, read_at, created_at) values
  -- c1: seeker ↔ 하나 (마지막 2개 안 읽음)
  ('d0000000-0000-0000-0000-000000000101', 'c0000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222',
   '안녕하세요! 괴정동 원룸 아직 양도 가능한가요?', now() - interval '23 hours', now() - interval '1 day'),
  ('d0000000-0000-0000-0000-000000000102', 'c0000000-0000-0000-0000-000000000001', '44444444-4444-4444-4444-444444444444',
   '네 아직 가능해요 :) 언제쯤 입주 생각하세요?', now() - interval '22 hours', now() - interval '23 hours'),
  ('d0000000-0000-0000-0000-000000000103', 'c0000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222',
   '다음 주 월요일부터 들어가고 싶어요. 방 한번 볼 수 있을까요?', now() - interval '21 hours', now() - interval '22 hours'),
  ('d0000000-0000-0000-0000-000000000104', 'c0000000-0000-0000-0000-000000000001', '44444444-4444-4444-4444-444444444444',
   '그럼 이번 주 토요일 오후 2시 괜찮으세요? 영상통화로 먼저 보셔도 돼요.', null, now() - interval '3 hours'),
  ('d0000000-0000-0000-0000-000000000105', 'c0000000-0000-0000-0000-000000000001', '44444444-4444-4444-4444-444444444444',
   '집주인분께도 미리 말씀드려 둘게요!', null, now() - interval '2 hours'),

  -- c2: seeker ↔ owner
  ('d0000000-0000-0000-0000-000000000201', 'c0000000-0000-0000-0000-000000000002', '22222222-2222-2222-2222-222222222222',
   '오피스텔 관리비에 뭐가 포함돼 있나요?', now() - interval '3 days', now() - interval '3 days'),
  ('d0000000-0000-0000-0000-000000000202', 'c0000000-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111',
   '수도·인터넷 포함이고 전기·가스는 따로예요. 한 달에 평균 5만원 정도 나왔어요.', now() - interval '3 days' + interval '1 hour', now() - interval '3 days' + interval '30 minutes'),
  ('d0000000-0000-0000-0000-000000000203', 'c0000000-0000-0000-0000-000000000002', '22222222-2222-2222-2222-222222222222',
   '감사합니다! 조금 더 고민해보고 연락드릴게요.', now() - interval '2 days', now() - interval '3 days' + interval '2 hours'),

  -- c3: 태양 ↔ owner (교대 진행 중)
  ('d0000000-0000-0000-0000-000000000301', 'c0000000-0000-0000-0000-000000000003', '77777777-7777-7777-7777-777777777777',
   '가장동 원룸 교대 요청 드렸어요! 다음 달 초 입주 희망합니다.', now() - interval '10 days', now() - interval '10 days'),
  ('d0000000-0000-0000-0000-000000000302', 'c0000000-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111',
   '수락했어요. 토요일에 방 보러 오세요~', now() - interval '9 days', now() - interval '9 days' - interval '2 hours'),
  ('d0000000-0000-0000-0000-000000000303', 'c0000000-0000-0000-0000-000000000003', '77777777-7777-7777-7777-777777777777',
   '방 너무 좋네요. 진행하고 싶어요!', now() - interval '7 days', now() - interval '7 days'),
  ('d0000000-0000-0000-0000-000000000304', 'c0000000-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111',
   '집주인분께 연락드렸고, 이번 주 안에 답 주신대요.', now() - interval '2 days', now() - interval '2 days'),

  -- c4: 민수 ↔ 하나 (교대 완료)
  ('d0000000-0000-0000-0000-000000000401', 'c0000000-0000-0000-0000-000000000004', '55555555-5555-5555-5555-555555555555',
   '둔산동 오피스텔 문의드려요!', now() - interval '25 days', now() - interval '25 days'),
  ('d0000000-0000-0000-0000-000000000402', 'c0000000-0000-0000-0000-000000000004', '44444444-4444-4444-4444-444444444444',
   '네 반가워요! 편하게 물어보세요.', now() - interval '25 days', now() - interval '25 days' + interval '20 minutes'),
  ('d0000000-0000-0000-0000-000000000403', 'c0000000-0000-0000-0000-000000000004', '55555555-5555-5555-5555-555555555555',
   '열쇠 잘 받았어요. 덕분에 이사 잘 했습니다 🙏', now() - interval '5 days', now() - interval '5 days'),
  ('d0000000-0000-0000-0000-000000000404', 'c0000000-0000-0000-0000-000000000004', '44444444-4444-4444-4444-444444444444',
   '전입신고 꼭 하시고 잘 지내세요!', now() - interval '5 days', now() - interval '5 days' + interval '1 hour'),

  -- c5: 민수 ↔ owner (교대 요청 대기)
  ('d0000000-0000-0000-0000-000000000501', 'c0000000-0000-0000-0000-000000000005', '55555555-5555-5555-5555-555555555555',
   '가수원동 투룸, 친구랑 같이 살려고 하는데 교대 요청 드렸어요!', null, now() - interval '2 days')
on conflict (id) do nothing;

update public.conversations c
   set last_message_at = m.max_at
  from (select conversation_id, max(created_at) as max_at from public.messages group by conversation_id) m
 where m.conversation_id = c.id;

-- ---------- 교대 진행 ----------
insert into public.handovers (id, listing_id, owner_id, seeker_id, status, move_in_date, created_at, updated_at) values
  -- 진행 중: 집주인 연락 단계 (owner 가 체크 → 태양 체크 → 다음 단계 시연)
  ('b0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000011',
   '11111111-1111-1111-1111-111111111111', '77777777-7777-7777-7777-777777777777',
   'landlord_contacted', null, now() - interval '10 days', now() - interval '2 days'),
  -- 완료
  ('b0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000013',
   '44444444-4444-4444-4444-444444444444', '55555555-5555-5555-5555-555555555555',
   'completed', current_date - 5, now() - interval '24 days', now() - interval '5 days'),
  -- 요청 대기: owner 가 수락 시연
  ('b0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000004',
   '11111111-1111-1111-1111-111111111111', '55555555-5555-5555-5555-555555555555',
   'requested', null, now() - interval '2 days', now() - interval '2 days')
on conflict (id) do nothing;

-- 체크리스트 (request_handover 함수와 같은 항목)
insert into public.handover_checklist (handover_id, stage, item_key, owner_checked, seeker_checked)
select h.id, i.stage::public.handover_status, i.item_key,
       case when h.id = 'b0000000-0000-0000-0000-000000000002' then true
            when h.id = 'b0000000-0000-0000-0000-000000000001' and i.stage in ('accepted') then true
            when h.id = 'b0000000-0000-0000-0000-000000000001' and i.item_key = 'landlord_consent' then true
            else false end,
       case when h.id = 'b0000000-0000-0000-0000-000000000002' then true
            when h.id = 'b0000000-0000-0000-0000-000000000001' and i.stage in ('accepted') then true
            else false end
  from public.handovers h
  cross join (values
    ('accepted',           'room_checked'),
    ('landlord_contacted', 'landlord_consent'),
    ('landlord_approved',  'contract_signed'),
    ('contract_signed',    'deposit_plan'),
    ('contract_signed',    'bills_plan'),
    ('move_in_scheduled',  'keys_handed'),
    ('move_in_scheduled',  'utilities_transferred'),
    ('move_in_scheduled',  'move_in_report')
  ) as i(stage, item_key)
 where h.id in ('b0000000-0000-0000-0000-000000000001',
                'b0000000-0000-0000-0000-000000000002',
                'b0000000-0000-0000-0000-000000000003')
on conflict (handover_id, item_key) do nothing;

-- 진행 기록 (타임라인)
insert into public.handover_events (id, handover_id, actor_id, from_status, to_status, note, created_at) values
  ('f0000000-0000-0000-0000-000000000101', 'b0000000-0000-0000-0000-000000000001', '77777777-7777-7777-7777-777777777777',
   null, 'requested', null, now() - interval '10 days'),
  ('f0000000-0000-0000-0000-000000000102', 'b0000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
   'requested', 'accepted', '토요일에 방 보러 오세요', now() - interval '9 days'),
  ('f0000000-0000-0000-0000-000000000103', 'b0000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
   'accepted', 'landlord_contacted', '집주인께 문자로 연락드림', now() - interval '2 days'),

  ('f0000000-0000-0000-0000-000000000201', 'b0000000-0000-0000-0000-000000000002', '55555555-5555-5555-5555-555555555555',
   null, 'requested', null, now() - interval '24 days'),
  ('f0000000-0000-0000-0000-000000000202', 'b0000000-0000-0000-0000-000000000002', '44444444-4444-4444-4444-444444444444',
   'requested', 'accepted', null, now() - interval '23 days'),
  ('f0000000-0000-0000-0000-000000000203', 'b0000000-0000-0000-0000-000000000002', '44444444-4444-4444-4444-444444444444',
   'accepted', 'landlord_contacted', null, now() - interval '20 days'),
  ('f0000000-0000-0000-0000-000000000204', 'b0000000-0000-0000-0000-000000000002', '44444444-4444-4444-4444-444444444444',
   'landlord_contacted', 'landlord_approved', '집주인 새 계약 OK', now() - interval '18 days'),
  ('f0000000-0000-0000-0000-000000000205', 'b0000000-0000-0000-0000-000000000002', '55555555-5555-5555-5555-555555555555',
   'landlord_approved', 'contract_signed', '부동산에서 계약 완료', now() - interval '14 days'),
  ('f0000000-0000-0000-0000-000000000206', 'b0000000-0000-0000-0000-000000000002', '44444444-4444-4444-4444-444444444444',
   'contract_signed', 'move_in_scheduled', null, now() - interval '10 days'),
  ('f0000000-0000-0000-0000-000000000207', 'b0000000-0000-0000-0000-000000000002', '55555555-5555-5555-5555-555555555555',
   'move_in_scheduled', 'completed', '이사 잘 했어요!', now() - interval '5 days'),

  ('f0000000-0000-0000-0000-000000000301', 'b0000000-0000-0000-0000-000000000003', '55555555-5555-5555-5555-555555555555',
   null, 'requested', null, now() - interval '2 days')
on conflict (id) do nothing;

-- 결과 확인
select
  (select count(*) from public.profiles)      as profiles,
  (select count(*) from public.listings)      as listings,
  (select count(*) from public.conversations) as conversations,
  (select count(*) from public.messages)      as messages,
  (select count(*) from public.handovers)     as handovers,
  (select count(*) from public.favorites)     as favorites;
